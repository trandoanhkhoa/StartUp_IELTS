import fs from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { load } from "cheerio";
import { request } from "playwright";

const api = "https://api.youpass.vn/v1/public";
const client = await request.newContext({ timeout: 16000, extraHTTPHeaders: { referer: "https://youpass.vn/" } });
let rateLimited = false;
async function get(resource) {
  for (let attempt = 0; attempt < 3 && !rateLimited; attempt++) {
    const response = await client.get(api + resource, { maxRetries: 1 }).catch(() => null);
    if (response) {
      try {
        if (response.ok()) return (await response.json()).data;
        if (response.status() === 429) rateLimited = true;
        if (response.status() < 500) throw new Error(resource + " HTTP " + response.status());
      } finally { await response.dispose(); }
    }
    await delay(500 * (attempt + 1));
  }
  throw new Error("Unable to fetch " + resource);
}

function promptText(question) {
  if (!question) return "";
  const $ = load(question.content_writing || question.title || question.text || "");
  $("br").replaceWith("\n");
  $("p, div, li").append("\n");
  return $("body").text().replace(/[^\S\n]+/g, " ").split("\n").map((line) => line.trim()).filter(Boolean).join("\n\n");
}

const mediaHost = "https://cms.youpass.vn/assets/";
function asset(value) {
  if (typeof value !== "string") return null;
  if (/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value)) return mediaHost + value;
  if (value.startsWith(mediaHost)) return value;
  return null;
}

function sourceName(item) {
  if (item.tags?.some((tag) => tag.code === "YOUPASS_COLLECT") || /youpass collect/i.test(item.title)) return "VOL";
  if (/^\[(?:C\d+T\d+|CAM|Cambridge)/i.test(item.title)) return "Cambridge";
  if (/actual|real test/i.test(item.title)) return "Actual Test";
  if (/simulation/i.test(item.title)) return "Simulation";
  return "VOL";
}

const chartPattern = /line|pie|bar|table|chart|mixed|map|process|diagram/i;
const essayPattern = /agree|discuss|advantage|disadvantage|cause|problem|solution|part question|positive|negative|direct question/i;
async function project(item, task) {
  const record = task === 1 ? await get("/quizzes/" + item.id + "/false/null") : item;
  const question = record?.questions?.[0];
  const questionText = promptText(question);
  if (!questionText) throw new Error("Missing prompt");
  const displayTitle = item.title?.trim() || questionText.split(/(?<=[.!?])\s+/)[0];
  const tags = (item.tags ?? []).filter((tag) => !/task [12]|youpass collect|cambridge|actual|simulation/i.test(tag.title));
  const type = tags.find((tag) => (task === 1 ? chartPattern : essayPattern).test(tag.title));
  const category = task === 2 ? tags.find((tag) => !essayPattern.test(tag.title) && !/^C\d/i.test(tag.title))?.title.trim() : null;
  const graph = task === 1 ? asset(question.writing_graph_image) : null;
  const embedded = task === 1 ? load(question.content_writing ?? "")("img").first().attr("src") : null;
  const imageUrl = graph ?? asset(embedded);
  return {
    quizId: item.id, task, title: displayTitle.replace(/\bYouPass Collect\b/gi, "VOL"),
    question: questionText, source: sourceName(item), type: type?.title ?? question.writing_graph_type ?? null,
    category: category ?? null, imageUrl,
    visualNotes: task === 1 && typeof question.writing_graph_description === "string" ? question.writing_graph_description.trim() : null,
  };
}

async function collect(task) {
  const file = new URL("writing_task" + task + ".json", import.meta.url);
  const list = (page) => get("/quizzes/list/7/3/" + page + "/true/" + task + "/null/null/null");
  const first = await list(1);
  const items = [...first.items];
  for (let page = 2; page <= Math.ceil(first.total / first.page_size); page++) items.push(...(await list(page)).items);
  const unique = [...new Map(items.map((item) => [item.id, item])).values()];
  if (unique.length !== first.total) throw new Error("Catalogue changed or has duplicate IDs for Task " + task + ": " + unique.length + "/" + first.total);
  const cached = new Map((fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).quizzes : []).map((x) => [x.quizId, x]));
  const records = new Map();
  const errors = [];
  let next = 0;
  function save() {
    const tmp = new URL(file.href + ".tmp");
    fs.writeFileSync(tmp, JSON.stringify({ task, catalogueCount: unique.length, quizzes: [...records.values()].sort((a,b) => a.quizId-b.quizId), errors }, null, 2));
    fs.renameSync(tmp, file);
  }
  async function worker() {
    while (!rateLimited && next < unique.length) {
      const item = unique[next++];
      try {
        const previous = cached.get(item.id);
        if (previous && task === 2) {
          const topic = (item.tags ?? []).find((tag) => !/task [12]|youpass collect|cambridge|actual|simulation/i.test(tag.title) &&
            !essayPattern.test(tag.title) && !/^C\d/i.test(tag.title));
          previous.category = topic?.title.trim() ?? null;
        }
        records.set(item.id, previous ?? await project(item, task));
      } catch (error) {
        errors.push({ quizId: item.id, reason: error.message });
      }
      if (records.size % 25 === 0) {
        save();
        console.log("Task " + task + ": " + records.size + "/" + unique.length);
      }
      if (task === 1) await delay(150);
    }
  }
  await Promise.all(Array.from({ length: task === 1 ? 4 : 1 }, worker));
  save();
  console.log("Task " + task + ": " + records.size + "/" + unique.length + "; errors " + JSON.stringify(errors));
  if (records.size !== unique.length) process.exitCode = 1;
}

try {
  for (const outcome of await Promise.allSettled([collect(1), collect(2)])) {
    if (outcome.status === "rejected") {
      console.error(outcome.reason.message);
      process.exitCode = 1;
    }
  }
} finally { await client.dispose(); }

