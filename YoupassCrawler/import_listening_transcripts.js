import { readFile } from "node:fs/promises";
import pg from "pg";

const { "4part_in_test": tests } = JSON.parse(
  await readFile(new URL("./4part_in_test.json", import.meta.url), "utf8"),
);
const groups = [];
const segments = [];
for (const { data } of tests) {
  for (const [name, quiz] of Object.entries(data.quizzes)) {
    if (!/^part_[1-4]$/.test(name)) continue;
    for (const [order, group] of (quiz.vocabs ?? []).entries()) {
      groups.push({ id: group.id, quiz_id: quiz.id, value: group.value, sort_order: order });
      for (const [position, line] of (group.children ?? []).entries()) {
        if (!line.value?.trim()) continue;
        segments.push({
          id: line.id, group_id: group.id, quiz_id: quiz.id, value: line.value,
          speaker: line.meta?.speaker, time_from: line.meta?.from,
          time_to: line.meta?.to, sort_order: position,
        });
      }
    }
  }
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query("BEGIN");
  const groupResult = await client.query(`
    INSERT INTO listening_vocab_groups (id, quiz_id, value, sort_order)
    SELECT src.id, src.quiz_id, src.value, src.sort_order
    FROM jsonb_to_recordset($1::jsonb) AS src(id bigint, quiz_id bigint, value text, sort_order int)
    JOIN listening_quizzes quiz ON quiz.id = src.quiz_id
    ON CONFLICT (id) DO NOTHING
  `, [JSON.stringify(groups)]);
  const segmentResult = await client.query(`
    INSERT INTO listening_vocab_segments (id, vocab_group_id, value, speaker, time_from, time_to, sort_order)
    SELECT src.id, src.group_id, src.value, src.speaker, src.time_from, src.time_to, src.sort_order
    FROM jsonb_to_recordset($1::jsonb) AS src(
      id bigint, group_id bigint, quiz_id bigint, value text, speaker text,
      time_from numeric, time_to numeric, sort_order int
    )
    JOIN listening_vocab_groups grp ON grp.id = src.group_id AND grp.quiz_id = src.quiz_id
    ON CONFLICT (id) DO NOTHING
  `, [JSON.stringify(segments)]);
  await client.query("COMMIT");
  console.log(`Inserted ${groupResult.rowCount} transcript groups and ${segmentResult.rowCount} lines.`);
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}

