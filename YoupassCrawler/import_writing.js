import fs from "node:fs/promises";
import pg from "pg";
const { DATABASE_URL } = process.env;
if (!DATABASE_URL) throw new Error("DATABASE_URL is required.");
const files = await Promise.all([1, 2].map(async (task) =>
  JSON.parse(await fs.readFile(new URL("writing_task" + task + ".json", import.meta.url), "utf8")),
));
for (const { task, catalogueCount, quizzes, errors } of files) {
  if (!catalogueCount || quizzes.length !== catalogueCount || errors.length ||
      quizzes.some((q) => q.task !== task || !q.title || !q.question)) throw new Error("Incomplete Task " + task);
}
const records = files.flatMap(({ quizzes }) => quizzes);
if (new Set(records.map((q) => q.quizId)).size !== records.length) throw new Error("Duplicate Writing quiz IDs.");
const c = new pg.Client({ connectionString: DATABASE_URL, connectionTimeoutMillis: 5000 });
await c.connect();
try {
  await c.query("BEGIN");
  await c.query((await fs.readFile(new URL("writing_practice_schema.sql", import.meta.url), "utf8")).replace(/^\uFEFF/, ""));
  await c.query("LOCK TABLE writing_prompt_sources IN SHARE ROW EXCLUSIVE MODE");
  for (const record of records) {
    const prior = await c.query("SELECT writing_id FROM writing_prompt_sources WHERE source_quiz_id = $1", [record.quizId]);
    const values = ["Task " + record.task, record.title, record.question, record.imageUrl, record.source, record.type, record.category];
    let writingId = prior.rows[0]?.writing_id;
    if (writingId) {
      await c.query(`UPDATE writings SET task_type=$1, title=$2, question=$3, image_url=$4, source=$5, type=$6, category=$7 WHERE id=$8`,
        [...values, writingId]);
    } else {
      const inserted = await c.query(`INSERT INTO writings (task_type,title,question,image_url,source,type,category)
        VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`, values);
      writingId = inserted.rows[0].id;
    }
    await c.query(`INSERT INTO writing_prompt_sources (writing_id, source_quiz_id, visual_notes) VALUES($1,$2,$3)
      ON CONFLICT (source_quiz_id) DO UPDATE SET visual_notes=EXCLUDED.visual_notes`,
      [writingId, record.quizId, record.visualNotes]);
  }
  const check = await c.query("SELECT count(*)::integer AS total FROM writing_prompt_sources WHERE source_quiz_id=ANY($1::integer[])",
    [records.map(({ quizId }) => quizId)]);
  if (check.rows[0].total !== records.length) throw new Error("Post-import verification failed.");
  const commit = process.argv.includes("--commit");
  await c.query(commit ? "COMMIT" : "ROLLBACK");
  console.log(commit ? "Writing import committed" : "Writing import checked and rolled back", files.map(f=>[f.task,f.quizzes.length]));
} catch (error) {
  await c.query("ROLLBACK");
  console.error(error.message);
  process.exitCode = 1;
} finally { await c.end(); }

