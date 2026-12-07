import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout } from "node:timers/promises";
import { request } from "playwright";

const directory = path.dirname(fileURLToPath(import.meta.url));
const audioDirectory = process.env.LISTENING_AUDIO_DIRECTORY ?? path.resolve(
  directory, "../../StartUp_IELTS_Backend/Startup_IELTS/Listening/audio-listening-tests",
);
const idSource = fs.readFileSync(path.join(directory, "Actual-testsId.js"), "utf8");
const idList = idSource.match(/const\s+ids\s*=\s*(\[[\d,\s]+\])/);
if (!idList) throw new Error("Cannot read Actual test IDs.");
const ids = [...new Set(idList[1].match(/\d+/g).map(Number))];
const cache = path.join(directory, "Actual_youpass_collect_parts.json");
const records = new Map((fs.existsSync(cache) ? JSON.parse(fs.readFileSync(cache, "utf8")).quizzes : [])
  .filter((quiz) => ids.includes(quiz.id)).map((quiz) => [quiz.id, quiz]));

function save() {
  const temp = cache + ".tmp";
  fs.writeFileSync(temp, JSON.stringify({ quizzes: ids.filter((id) => records.has(id)).map((id) => records.get(id)) }, null, 2));
  fs.renameSync(temp, cache);
}
const formats = new Map([["audio/mpeg", "mp3"], ["audio/mp4", "m4a"], ["audio/x-m4a", "m4a"], ["audio/wav", "wav"], ["audio/x-wav", "wav"], ["audio/ogg", "ogg"]]);
const client = await request.newContext({ timeout: 30000, extraHTTPHeaders: { referer: "https://e-learning.youpass.vn/" } });
let stopped = false;

async function fetchResource(url) {
  try {
    return await client.get(url, { maxRetries: 1 });
  } catch {
    throw new Error("Network request failed for " + new URL(url).pathname);
  }
}

async function download(passage, quizId) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(passage.file_id ?? "")) {
    throw new Error("Missing or invalid audio file_id for passage " + passage.id);
  }
  const stem = "actual-" + quizId + "-" + passage.file_id;
  for (const extension of new Set(formats.values())) {
    const file = stem + "." + extension;
    if (fs.existsSync(path.join(audioDirectory, file)) && fs.statSync(path.join(audioDirectory, file)).size > 0) {
      return "/listening/audio-listening-tests/" + file;
    }
  }
  const response = await fetchResource("https://cms.youpass.vn/assets/" + passage.file_id);
  try {
    if (response.status() === 429) stopped = true;
    const type = response.headers()["content-type"]?.split(";")[0];
    const extension = formats.get(type);
    if (response.status() !== 200 || !extension) throw new Error("Audio response " + response.status() + " " + type);
    const body = await response.body();
    const size = Number(response.headers()["content-length"]);
    if (!body.length || (size && size !== body.length)) throw new Error("Incomplete audio file.");
    const file = stem + "." + extension;
    const destination = path.join(audioDirectory, file);
    fs.writeFileSync(destination + ".tmp", body);
    fs.renameSync(destination + ".tmp", destination);
    return "/listening/audio-listening-tests/" + file;
  } finally {
    await response.dispose();
  }
}

async function collect(id) {
  const previous = records.get(id);
  if (previous?.parts.length && previous.parts.every((part) =>
    part.audio_src && fs.existsSync(path.join(audioDirectory, path.basename(part.audio_src))) &&
    fs.statSync(path.join(audioDirectory, path.basename(part.audio_src))).size > 0,
  )) return;
  const response = await fetchResource("https://api.youpass.vn/v1/public/quizzes/" + id + "/true/null");
  let quiz;
  try {
    if (response.status() === 429) stopped = true;
    if (!response.ok()) throw new Error("Quiz HTTP " + response.status());
    ({ data: quiz } = await response.json());
  } finally {
    await response.dispose();
  }
  if (quiz?.id !== id || !quiz.title?.trim() || !quiz.parts?.length) throw new Error("Incomplete quiz response.");
  const parts = [];
  for (const part of quiz.parts) {
    if (!part.question_sets?.some((set) => set.questions?.length)) throw new Error("No questions for passage " + part.id);
    const audio_src = await download(part, id);
    parts.push({
      id: part.id, passage: part.passage, time: part.time, file_id: part.file_id, audio_src,
      vocabs: (part.vocabs ?? []).map((group) => ({
        id: group.id, value: group.value, skill: group.skill, created_at: group.created_at, learning_status: group.learning_status,
        children: (group.children ?? []).map((line) => ({
          id: line.id, value: line.value, skill: line.skill, created_at: line.created_at, learning_status: line.learning_status,
          meta: { speaker: line.meta?.speaker, from: line.meta?.from, to: line.meta?.to },
        })),
      })),
      question_sets: part.question_sets.map((set) => ({
        id: set.id, title: set.title, description: set.description, content: set.content, explain: set.explain,
        question_type: set.question_type, question_count: set.question_count, max_selections: set.max_selections,
        sort: set.sort, options: set.options,
        questions: (set.questions ?? []).map((question) => ({
          id: question.id, question_type: question.question_type, title: question.title, status: question.status,
          listen_from: question.listen_from, correct_answer: question.correct_answer, correct_answers: question.correct_answers,
          text: question.text, locate_info: question.locate_info, sort: question.sort, order: question.order, options: question.options,
        })),
      })),
    });
  }
  const title = quiz.title.trim().replace(/^\[\s*Actual\s*(?:-\s*)?Test\s*\]\s*(?:[-\u2013\u2014]\s*)?/i, "").trim();
  if (!title) throw new Error("Empty Actual title.");
  records.set(id, { id, title: "[Actual - Test] - " + title, thumbnail: quiz.thumbnail, quiz_type: quiz.quiz_type, parts });
  save();
  console.log(records.size + "/" + ids.length + " " + id + " " + title);
}

if (!fs.statSync(audioDirectory).isDirectory()) throw new Error("Audio directory is unavailable.");
let next = 0;
const failures = [];
async function worker() {
  while (!stopped && next < ids.length) {
    const id = ids[next++];
    try {
      await collect(id);
    } catch (error) {
      failures.push([id, error.message]);
    }
    await setTimeout(250);
  }
}
try {
  await Promise.all(Array.from({ length: 3 }, worker));
} finally {
  await client.dispose();
}
console.log("Cached " + records.size + "/" + ids.length + " quizzes.");
if (failures.length) console.error("Failed IDs:", JSON.stringify(failures));
if (records.size !== ids.length) process.exitCode = 1;

