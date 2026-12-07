import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const directory = path.dirname(fileURLToPath(import.meta.url));
const audioDirectory = process.env.LISTENING_AUDIO_DIRECTORY ?? path.resolve(
  directory, "../../StartUp_IELTS_Backend/Startup_IELTS/Listening/audio-listening-tests",
);
const { quizzes } = JSON.parse(fs.readFileSync(path.join(directory, "Actual_youpass_collect_parts.json"), "utf8"));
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

const idSource = fs.readFileSync(path.join(directory, "Actual-testsId.js"), "utf8");
const idList = idSource.match(/const\s+ids\s*=\s*(\[[\d,\s]+\])/);
if (!idList) throw new Error("Cannot read Actual IDs.");
const ids = new Set(idList[1].match(/\d+/g).map(Number));
if (quizzes.length !== ids.size || new Set(quizzes.map((quiz) => quiz.id)).size !== ids.size ||
    quizzes.some((quiz) => !ids.has(quiz.id))) {
  throw new Error("The crawl cache must contain exactly the requested Actual IDs.");
}

const jsonb = (value) => value == null ? null : JSON.stringify(value);
const code = (value) => String(value ?? "").trim().toUpperCase();

function preserveUniqueTranscriptId() {
  const seen = new Set();
  let nextId = 1_000_000_000;
  return (sourceId) => {
    if (!Number.isSafeInteger(sourceId) || sourceId <= 0 || sourceId >= 1_000_000_000) {
      throw new Error("Unexpected source transcript ID: " + sourceId);
    }
    if (seen.has(sourceId)) return nextId++;
    seen.add(sourceId);
    return sourceId;
  };
}

const groupId = preserveUniqueTranscriptId();
const segmentId = preserveUniqueTranscriptId();

for (const quiz of quizzes) {
  if (!quiz.title.startsWith("[Actual - Test] - ") || quiz.parts.length !== 1) {
    throw new Error("Unexpected Actual title or passage count for quiz " + quiz.id);
  }
  tests.push([quiz.id, quiz.title, quiz.thumbnail, null, null, "Actual - Test"]);

  for (const passage of quiz.parts) {
    const number = passage.passage;
    const fileName = path.basename(passage.audio_src ?? "");
    const audioUrl = "/listening/audio-listening-tests/" + fileName;
    if (passage.audio_src !== audioUrl || !fileName.startsWith("actual-" + quiz.id + "-")) {
      throw new Error("Unexpected audio URL for " + quiz.id);
    }
    const info = fs.statSync(path.join(audioDirectory, fileName));
    if (!info.isFile() || !info.size) throw new Error("Missing audio: " + fileName);

    const questionCount = passage.question_sets.reduce((total, set) => total + (set.question_count ?? set.questions.length), 0);
    parts.push([
      quiz.id, quiz.id, "part_" + (number || 1), null, null, passage.time, questionCount, number || 1, number,
      quiz.title, quiz.thumbnail, audioUrl,
    ]);

    for (const [groupIndex, group] of (passage.vocabs ?? []).entries()) {
      const localGroupId = groupId(group.id);
      groups.push([localGroupId, quiz.id, group.value, group.skill, group.created_at, group.learning_status, groupIndex]);
      for (const [segmentIndex, segment] of (group.children ?? []).entries()) {
        segments.push([
          segmentId(segment.id), localGroupId, segment.value, segment.skill, segment.created_at, segment.learning_status,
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
          : set.options ?? [];
        const hasMarkedChoice = choices.some((option) => option.is_correct === true);
        const markedChoices = choices.map((option) => hasMarkedChoice
          ? option.is_correct === true
          : correctCodes.has(code(option.option)));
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
    console.log("Import committed. Counts and all Actual audio URLs verified.");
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

