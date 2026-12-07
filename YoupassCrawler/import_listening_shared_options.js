import { readFile } from "node:fs/promises";
import pg from "pg";

const file = new URL("./vol_youpass_collect_parts.json", import.meta.url);
const { full_test_vol: tests } = JSON.parse(await readFile(file, "utf8"));
const rows = [];

for (const test of tests) {
  for (const quiz of Object.values(test)) {
    for (const part of quiz?.parts ?? []) {
      for (const set of part.question_sets ?? []) {
        for (const question of set.questions ?? []) {
          if (question.options?.length) continue;

          for (const [index, option] of (set.options ?? []).entries()) {
            if (!option.option?.trim()) continue;
            rows.push({
              quiz_id: quiz.id,
              set_id: set.id,
              question_id: question.id,
              code: option.option,
              label: option.text,
              sort_order: index + 1,
            });
          }
        }
      }
    }
  }
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const result = await client.query(`
    INSERT INTO listening_question_options (question_id, option, text, is_correct, sort_order)
    SELECT question.id, src.code, src.label,
           COALESCE(upper(trim(question.correct_answer)) = upper(trim(src.code)), false),
           src.sort_order
    FROM jsonb_to_recordset($1::jsonb) AS src(
      quiz_id bigint, set_id bigint, question_id bigint, code text, label text, sort_order int
    )
    JOIN listening_question_sets question_set ON question_set.id = src.set_id AND question_set.quiz_id = src.quiz_id
    JOIN listening_questions question ON question.id = src.question_id AND question.question_set_id = question_set.id
    WHERE NOT EXISTS (
      SELECT 1 FROM listening_question_options existing WHERE existing.question_id = question.id
    )
  `, [JSON.stringify(rows)]);
  console.log(`Inserted ${result.rowCount} options for questions with no existing choices.`);
} finally {
  await client.end();
}
