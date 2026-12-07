import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const directory = path.dirname(fileURLToPath(import.meta.url));
const audioDirectory = process.env.LISTENING_AUDIO_DIRECTORY ?? path.resolve(
  directory, "../../StartUp_IELTS_Backend/Startup_IELTS/Listening/audio-dictation",
);
const { quizzes } = JSON.parse(fs.readFileSync(path.join(directory, "CAM_youpass_collect_parts.json"), "utf8"));
const commit = process.argv.includes("--commit");
const { DATABASE_URL } = process.env;
if (!DATABASE_URL) throw new Error("DATABASE_URL is required.");

const tables = [
  ["listening_tests", "id title thumbnail book_code status source"],
  ["listening_quizzes", "id test_id quiz_type type mock_test_type time question_count sort passage title thumbnail audio_src"],
  ["listening_vocab_groups", "id quiz_id value skill created_at learning_status sort_order"],
  ["listening_vocab_segments", "id vocab_group_id value skill created_at learning_status speaker time_from time_to sort_order"],
  ["listening_question_sets", "id quiz_id title description content question_type question_count max_selections sort_order explain"],
  ["listening_questions", "id question_set_id question_type title status listen_from correct_answer correct_answers text locate_info sort_order"],
  ["listening_question_options", "question_id option text is_correct sort_order"],
].map(([name, columns]) => ({ name, columns: columns.split(" "), rows: [] }));
const [tests, parts, groups, segments, sets, questions, options] = tables.map((table) => table.rows);

const testGroups = new Map();
const sourceOwners = new Map();
const choiceTypes = new Set(["MATCHING_ENDINGS", "TABLE_SELECTION", "NOTE_COMPLETION"]);
const jsonb = (value) => value == null ? null : JSON.stringify(value);
const code = (value) => String(value ?? "").trim().toUpperCase();

for (const quiz of quizzes) {
  const title = quiz.title.match(/^Orange (\d+) Listening - Test (\d+) - Listening Passage ([1-4])$/);
  if (!title || quiz.parts?.length !== 1) throw new Error("Unexpected Cambridge quiz: " + quiz.id);
  const [, book, testNumber, number] = title;
  const [passage] = quiz.parts;
  if (Number(number) !== passage.passage) throw new Error("Passage number mismatch: " + quiz.id);

  const key = book + "-" + testNumber;
  if (!testGroups.has(key)) testGroups.set(key, { book, testNumber, entries: [] });
  testGroups.get(key).entries.push({ quiz, passage, number: Number(number) });
  if (!sourceOwners.has(passage.quiz_id)) sourceOwners.set(passage.quiz_id, new Set());
  sourceOwners.get(passage.quiz_id).add(key);
}

for (const { book, testNumber, entries } of testGroups.values()) {
  if (new Set(entries.map(({ number }) => number)).size !== 4 || entries.length !== 4) {
    throw new Error("Incomplete Cambridge test: " + book + "-" + testNumber);
  }

  const testId = entries.map(({ passage }) => passage.quiz_id)
    .find((id) => Number.isSafeInteger(id) && sourceOwners.get(id).size === 1);
  if (!testId) throw new Error("Missing unambiguous test ID: " + book + "-" + testNumber);

  const title = "Cambridge " + book + " Listening - Test " + testNumber;
  tests.push([testId, title, null, "CAM" + book, null, "Cambridge"]);

  for (const { quiz, passage, number } of entries) {
    const fileName = "cam" + book + "-test-" + testNumber + "-part-" + number + ".mp3";
    const audioPath = path.join(audioDirectory, fileName);
    if (!fs.existsSync(audioPath) || !fs.statSync(audioPath).isFile() || fs.statSync(audioPath).size === 0) {
      throw new Error("Missing audio: " + audioPath);
    }

    const questionCount = passage.question_sets.reduce((total, set) => total + (set.question_count ?? set.questions.length), 0);
    parts.push([
      quiz.id, testId, "part_" + number, null, null, passage.time, questionCount, number, number,
      title + " - Part " + number, null, "/listening/audio-dictation/" + fileName,
    ]);

    for (const [groupIndex, group] of (passage.vocabs ?? []).entries()) {
      groups.push([group.id, quiz.id, group.value, group.skill, group.created_at, group.learning_status, groupIndex]);
      for (const [segmentIndex, segment] of (group.children ?? []).entries()) {
        segments.push([
          segment.id, group.id, segment.value, segment.skill, segment.created_at, segment.learning_status,
          segment.meta?.speaker, segment.meta?.from, segment.meta?.to, segmentIndex,
        ]);
      }
    }

    for (const [setIndex, set] of passage.question_sets.entries()) {
      sets.push([
        set.id, quiz.id, set.title, set.description, set.content, set.question_type,
        set.question_count ?? set.questions.length, set.max_selections, set.sort ?? setIndex + 1, set.explain,
      ]);

      for (const [questionIndex, question] of set.questions.entries()) {
        questions.push([
          question.id, set.id, question.question_type, question.title, question.status == null ? null : String(question.status),
          question.listen_from, question.correct_answer, jsonb(question.correct_answers ?? []), question.text,
          jsonb(question.locate_info), question.sort ?? question.order ?? questionIndex + 1,
        ]);
        const correctCodes = new Set([question.correct_answer, ...(question.correct_answers ?? [])].map(code).filter(Boolean));
        const choices = question.options?.length
          ? question.options
          : choiceTypes.has(set.question_type) ? set.options ?? [] : [];
        const markedChoices = choices.map((option) => option.is_correct ?? correctCodes.has(code(option.option)));
        if (choices.length && !markedChoices.some(Boolean)) throw new Error("No correct option for question " + question.id);

        for (const [index, option] of choices.entries()) {
          options.push([question.id, option.option, option.text, markedChoices[index], index + 1]);
        }
      }
    }
  }
}

async function insertRows(client, { name, columns, rows }) {
  for (let start = 0; start < rows.length; start += 300) {
    const batch = rows.slice(start, start + 300);
    const values = batch.flat();
    const placeholders = batch.map((row, index) =>
      "(" + row.map((_, column) => "$" + (index * columns.length + column + 1)).join(", ") + ")",
    );
    await client.query("INSERT INTO " + name + " (" + columns.join(", ") + ") VALUES " + placeholders.join(", "), values);
  }
}

async function main() {
  const client = new pg.Client({ connectionString: DATABASE_URL, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    await client.query(commit ? "BEGIN" : "BEGIN READ ONLY");
    if (commit) {
      await client.query("LOCK TABLE " + tables.map(({ name }) => name).join(", ") + " IN SHARE ROW EXCLUSIVE MODE");
    }
    for (const { name, columns, rows } of tables) {
      const ids = rows.map(([id]) => id);
      if (columns[0] === "id") {
        if (ids.some((id) => !Number.isSafeInteger(id)) || new Set(ids).size !== ids.length) {
          throw new Error("Invalid or repeated input IDs in " + name);
        }
        const existing = await client.query("SELECT id FROM " + name + " WHERE id = ANY($1::bigint[]) LIMIT 5", [ids]);
        if (existing.rowCount) throw new Error("Existing IDs in " + name + ": " + existing.rows.map(({ id }) => id).join(", "));
      }
      console.log(name + ": " + rows.length);
    }
    if (!commit) {
      await client.query("ROLLBACK");
      console.log("Preflight passed. No rows were written.");
      return;
    }
    for (const table of tables) await insertRows(client, table);

    for (const { name, columns, rows } of tables) {
      const ids = [...new Set(rows.map(([id]) => id))];
      const result = await client.query("SELECT count(*) FROM " + name + " WHERE " + columns[0] + " = ANY($1::bigint[])", [ids]);
      if (Number(result.rows[0].count) !== rows.length) throw new Error("Post-insert row count mismatch in " + name);
    }
    const result = await client.query(
      "SELECT id, audio_src FROM listening_quizzes WHERE id = ANY($1::bigint[])",
      [parts.map(([id]) => id)],
    );
    const storedAudio = new Map(result.rows.map(({ id, audio_src }) => [Number(id), audio_src]));
    for (const row of parts) {
      if (storedAudio.get(row[0]) !== row.at(-1)) throw new Error("Stored audio URL mismatch for quiz " + row[0]);
    }
    await client.query("COMMIT");
    console.log("Import committed. Counts and all Cambridge audio URLs verified.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

