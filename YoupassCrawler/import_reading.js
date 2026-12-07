import fs from "node:fs/promises";
import pg from "pg";
import { load } from "cheerio";

const { DATABASE_URL } = process.env;
if (!DATABASE_URL) throw new Error("DATABASE_URL is required.");

const files = ["reading_cam.json", "reading_youpass_collect.json", "reading_simulation.json"];
const catalogues = await Promise.all(files.map(async (file) =>
  JSON.parse(await fs.readFile(new URL(file, import.meta.url), "utf8")),
));
for (const { source, catalogCount, tests, errors } of catalogues) {
  if (!catalogCount || tests.length !== catalogCount || errors.length) throw new Error("Incomplete catalogue: " + source);
}

const tests = catalogues.flatMap(({ source, tests: entries }) => entries.map((test) => ({
  ...test,
  source,
  book: source === "Cambridge" ? test.book.replace(/^Orange Test /, "Cambridge ") : test.book,
})));
if (new Set(tests.map(({ id }) => id)).size !== tests.length) throw new Error("Duplicate mock test IDs.");
const counts = { tests: tests.length, parts: 0, sets: 0, questions: 0 };
for (const test of tests) {
  if (!test.title?.trim() || !test.book?.trim() || !test.parts.length ||
      new Set(test.parts.map((part) => part.section)).size !== test.parts.length) {
    throw new Error("Invalid test " + test.id);
  }
  for (const part of test.parts) {
    if (load(part.content ?? "")("body").text().trim().length < 1000 || !part.questionSets.length || !part.questionCount) {
      throw new Error("Incomplete passage " + part.passageId);
    }
    counts.parts++;
    for (const set of part.questionSets) {
      if (!set.questions.length) throw new Error("Empty question set " + set.id);
      counts.sets++;
      counts.questions += set.questions.length;
    }
  }
}

const client = new pg.Client({ connectionString: DATABASE_URL, connectionTimeoutMillis: 5000 });
await client.connect();
try {
  await client.query("BEGIN");
  const commit = process.argv.includes("--commit");
  if (process.argv.includes("--update-review")) {
    const payload = [JSON.stringify(tests)];
    const updatedTests = await client.query(`
      UPDATE reading_tests AS stored
      SET title = incoming.title, source = incoming.source, book = incoming.book
      FROM jsonb_to_recordset($1::jsonb) AS incoming(id bigint, title text, source text, book text)
      WHERE stored.id = incoming.id
    `, payload);
    const updatedParts = await client.query(`
      UPDATE reading_parts AS stored
      SET title = COALESCE(NULLIF(p->>'title', ''), stored.title)
      FROM jsonb_array_elements($1::jsonb) t CROSS JOIN LATERAL jsonb_array_elements(t->'parts') p
      WHERE stored.test_id = (t->>'id')::bigint AND stored.section = (p->>'section')::integer
        AND stored.source_passage_id = (p->>'passageId')::bigint
    `, payload);
    const locatedSets = `
      FROM jsonb_array_elements($1::jsonb) t CROSS JOIN LATERAL jsonb_array_elements(t->'parts') p
      JOIN reading_parts rp ON rp.test_id = (t->>'id')::bigint AND rp.section = (p->>'section')::integer
        AND rp.source_passage_id = (p->>'passageId')::bigint
      CROSS JOIN LATERAL jsonb_array_elements(p->'questionSets') WITH ORDINALITY AS sets(s, set_position)
    `;
    const updatedSets = await client.query(`
      UPDATE reading_question_sets AS stored
      SET title = s->>'title'
      ${locatedSets}
      WHERE stored.part_id = rp.id AND stored.sort_order = set_position AND stored.source_id = (s->>'id')::bigint
    `, payload);
    const updatedQuestions = await client.query(`
      UPDATE reading_questions AS stored
      SET title = q->>'title', locate_info = q->'locateInfo'
      ${locatedSets}
      JOIN reading_question_sets rs ON rs.part_id = rp.id AND rs.sort_order = set_position AND rs.source_id = (s->>'id')::bigint
      CROSS JOIN LATERAL jsonb_array_elements(s->'questions') WITH ORDINALITY AS questions(q, question_position)
      WHERE stored.question_set_id = rs.id AND stored.sort_order = question_position AND stored.source_id = (q->>'id')::bigint
    `, payload);
    if (updatedTests.rowCount !== counts.tests || updatedParts.rowCount !== counts.parts ||
        updatedSets.rowCount !== counts.sets || updatedQuestions.rowCount !== counts.questions) {
      throw new Error("Reading review updates could not be matched to all stored rows.");
    }
    await client.query(commit ? "COMMIT" : "ROLLBACK");
    console.log(commit ? "Reading review metadata and titles updated:" : "Reading review update checked and rolled back:", counts);
  } else if (process.argv.includes("--update-passages")) {
    const updates = tests.flatMap((test) => test.parts.map((part) => ({
      testId: test.id, section: part.section, quizId: part.quizId, passageId: part.passageId, content: part.content,
    })));
    const result = await client.query(`
      UPDATE reading_parts AS stored
      SET content = incoming.content
      FROM jsonb_to_recordset($1::jsonb) AS incoming(
        "testId" bigint, section integer, "quizId" bigint, "passageId" bigint, content text
      )
      WHERE stored.test_id = incoming."testId" AND stored.section = incoming.section
        AND stored.quiz_id = incoming."quizId" AND stored.source_passage_id = incoming."passageId"
    `, [JSON.stringify(updates)]);
    if (result.rowCount !== counts.parts) {
      throw new Error("Expected " + counts.parts + " stored passages; matched " + result.rowCount);
    }
    await client.query(commit ? "COMMIT" : "ROLLBACK");
    console.log(commit ? "Updated passage content:" : "Passage update checked and rolled back:", result.rowCount);
  } else {
    await client.query(await fs.readFile(new URL("reading_schema.sql", import.meta.url), "utf8"));
    await client.query("LOCK TABLE reading_tests IN SHARE ROW EXCLUSIVE MODE");
    const existing = await client.query("SELECT id FROM reading_tests WHERE id = ANY($1::bigint[]) LIMIT 1", [tests.map(({ id }) => id)]);
    if (existing.rowCount) throw new Error("Reading test already exists: " + existing.rows[0].id);

    const payload = [JSON.stringify(tests)];
    const testRows = await client.query(`
      INSERT INTO reading_tests (id, title, source, book, book_code, thumbnail, full_quiz_id, minutes)
      SELECT (t->>'id')::bigint, t->>'title', t->>'source', t->>'book', t->>'bookCode',
             t->>'thumbnail', (t->>'fullQuizId')::bigint, (t->>'minutes')::integer
      FROM jsonb_array_elements($1::jsonb) t`, payload);

    const partRows = await client.query(`
      INSERT INTO reading_parts (test_id, quiz_id, source_passage_id, section, title, minutes, question_count, content)
      SELECT (t->>'id')::bigint, (p->>'quizId')::bigint, (p->>'passageId')::bigint, (p->>'section')::integer,
             COALESCE(NULLIF(p->>'title', ''), 'Passage ' || (p->>'section')),
             (p->>'minutes')::integer, (p->>'questionCount')::integer, p->>'content'
      FROM jsonb_array_elements($1::jsonb) t CROSS JOIN LATERAL jsonb_array_elements(t->'parts') p`, payload);

    const setRows = await client.query(`
      INSERT INTO reading_question_sets (part_id, source_id, sort_order, title, question_type, description, content, explanation, max_selections, options)
      SELECT rp.id, (s->>'id')::bigint, position, s->>'title', s->>'type', s->>'description', s->>'content',
             s->>'explanation', (s->>'maxSelections')::integer, s->'options'
      FROM jsonb_array_elements($1::jsonb) t CROSS JOIN LATERAL jsonb_array_elements(t->'parts') p
      JOIN reading_parts rp ON rp.test_id = (t->>'id')::bigint AND rp.section = (p->>'section')::integer
      CROSS JOIN LATERAL jsonb_array_elements(p->'questionSets') WITH ORDINALITY AS sets(s, position)`, payload);

    const questionRows = await client.query(`
      INSERT INTO reading_questions (question_set_id, source_id, sort_order, number, title, text, question_type,
                                     correct_answer, correct_answers, locate_info, explanation, options)
      SELECT rs.id, (q->>'id')::bigint, question_position, (q->>'number')::integer, q->>'title', q->>'text',
             q->>'type', q->>'correctAnswer',
             CASE WHEN jsonb_typeof(q->'correctAnswers') = 'array' THEN q->'correctAnswers' ELSE '[]'::jsonb END,
             q->'locateInfo', q->>'explanation', q->'options'
      FROM jsonb_array_elements($1::jsonb) t CROSS JOIN LATERAL jsonb_array_elements(t->'parts') p
      JOIN reading_parts rp ON rp.test_id = (t->>'id')::bigint AND rp.section = (p->>'section')::integer
      CROSS JOIN LATERAL jsonb_array_elements(p->'questionSets') WITH ORDINALITY AS sets(s, set_position)
      JOIN reading_question_sets rs ON rs.part_id = rp.id AND rs.sort_order = set_position
      CROSS JOIN LATERAL jsonb_array_elements(s->'questions') WITH ORDINALITY AS questions(q, question_position)`, payload);

    if (testRows.rowCount !== counts.tests || partRows.rowCount !== counts.parts ||
        setRows.rowCount !== counts.sets || questionRows.rowCount !== counts.questions) {
      throw new Error("Row counts differ from the catalogue.");
    }
    await client.query(commit ? "COMMIT" : "ROLLBACK");
    console.log(commit ? "Reading import committed:" : "Reading import checked and rolled back:", counts);
  }
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}

