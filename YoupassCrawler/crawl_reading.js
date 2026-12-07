import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { request } from "playwright";
import { load } from "cheerio";

const directory = path.dirname(fileURLToPath(import.meta.url));
const sources = [["cam", "orange", "Cambridge"], ["youpass_collect", "youpass_collect", "VOL"], ["simulation", "simulation", "Simulation"]];
const api = "https://api.youpass.vn/v1/public";
const client = await request.newContext({
  timeout: 20000,
  extraHTTPHeaders: { referer: "https://youpass.vn/" },
});
let rateLimited = false;

async function read(resource) {
  if (rateLimited) throw new Error("Stopped after rate limit");
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await client.get(api + resource, { maxRetries: 1 }).catch(() => null);
    if (response) {
      try {
        if (response.ok()) {
          const { data } = await response.json();
          if (data == null) throw new Error(resource + " returned no data");
          return data;
        }
        if (response.status() === 429) rateLimited = true;
        if (response.status() < 500) throw new Error(resource + " HTTP " + response.status());
      } finally {
        await response.dispose();
      }
    }
    await delay(500 * (attempt + 1));
  }
  throw new Error("Could not fetch " + resource);
}

async function catalog(slug) {
  const endpoint = (page) => "/mock-test/4/" + page + "/1/priority.desc/" + slug;
  const first = await read(endpoint(1));
  const items = [...first.items];
  for (let page = 2; page <= Math.ceil(first.total / first.page_size); page++) {
    items.push(...(await read(endpoint(page))).items);
  }
  if (items.length !== first.total) throw new Error("Incomplete catalogue for " + slug);
  return items.flatMap((book) => book.mock_tests.map((test) => ({ ...test, book: book.title })));
}

function questionOption(option) {
  return { code: option.option, text: option.text, correct: option.is_correct };
}

function passageContent(part) {
  const html = part.content ?? "";
  const page = load(html);
  const existing = page("body").text().trim();
  const paragraphs = (part.vocabs ?? []).map((group) => {
    const parent = group.value?.trim() ?? "";
    const children = (group.children ?? []).map((item) => item.value?.trim()).filter(Boolean).join(" ");
    return parent.length >= children.length ? parent : children;
  }).filter(Boolean);
  const paragraphLength = paragraphs.reduce((sum, paragraph) => sum + paragraph.length, 0);

  // Some quizzes send complete markup; others only send a heading in content.
  if (existing.length >= 500 && existing.length >= paragraphLength * 0.85) return html;
  if (!paragraphs.length) return html;

  const escape = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const title = page("h1,h2,h3,h4").first().text().trim() || part.title?.trim();
  const firstParagraphIsTitle = title?.toLocaleLowerCase() === paragraphs[0].toLocaleLowerCase();
  const heading = title ? "<h2>" + escape(title) + "</h2>" : "";
  return heading + paragraphs.slice(firstParagraphIsTitle ? 1 : 0).map((value) => "<p>" + escape(value) + "</p>").join("");
}

function readingTitle(title) {
  return title?.replace(/\bYouPass Collect\b/gi, "VOL").replace(/\bYouPass\b/gi, "VOL") ?? title;
}

function readingLocateInfo(info, part) {
  if (!info || typeof info !== "object") return info;
  const ranges = [info, ...Object.values(info)]
    .flatMap((entry) => Array.isArray(entry?.paragraph_ranges) ? entry.paragraph_ranges : []);
  if (!ranges.length) return info;

  const snippets = new Set();
  const groups = part.vocabs ?? [];
  for (const { start, end } of ranges) {
    if (!Number.isInteger(start?.paragraph) || !Number.isInteger(end?.paragraph) ||
        start.paragraph < 1 || end.paragraph < start.paragraph || end.paragraph > groups.length) continue;
    for (let paragraph = start.paragraph; paragraph <= end.paragraph; paragraph++) {
      const group = groups[paragraph - 1];
      const lines = group.children?.map((line) => line.value?.trim()) ?? [];
      if (!lines.some(Boolean)) {
        if (group.value?.trim()) snippets.add(group.value.trim());
        continue;
      }
      const from = paragraph === start.paragraph ? Math.max(0, (start.sentence ?? 1) - 1) : 0;
      const to = paragraph === end.paragraph ? (end.sentence ?? lines.length) : lines.length;
      for (const line of lines.slice(from, to)) {
        if (line) snippets.add(line);
      }
    }
  }
  return snippets.size ? { ...info, readingSnippets: [...snippets] } : info;
}

function projectPart(ref, quiz, part, section) {
  const sets = part.question_sets ?? [];
  const content = passageContent(part);
  if (!content || !sets.some((set) => set.questions?.length)) {
    throw new Error("Incomplete Reading passage " + part.id + " in quiz " + quiz.id);
  }
  return {
    quizId: ref?.id ?? quiz.id, passageId: part.id, section,
    title: readingTitle(quiz.parts.length === 1 ? quiz.title : part.title),
    minutes: ref?.time ?? part.time ?? 20,
    questionCount: ref?.question_count ?? sets.reduce((sum, set) => sum + (set.question_count ?? set.questions?.length ?? 0), 0),
    content,
    questionSets: sets.filter((set) => set.questions?.length).map((set) => ({
      id: set.id, title: readingTitle(set.title), type: set.question_type, description: set.description, content: set.content,
      explanation: set.explain, maxSelections: set.max_selections, options: (set.options ?? []).map(questionOption),
      questions: set.questions.map((question) => ({
        id: question.id, title: readingTitle(question.title), text: question.text, type: question.question_type, number: question.order,
        correctAnswer: question.correct_answer, correctAnswers: question.correct_answers, locateInfo: readingLocateInfo(question.locate_info, part),
        explanation: question.explain, options: (question.options ?? []).map(questionOption),
      })),
    })),
  };
}

async function collect(test) {
  const detail = await read("/mock-test/detail/" + test.id);
  const refs = detail.quizzes;
  if (!refs) throw new Error("Missing quiz references for mock test " + test.id);
  const parts = [];
  let fullQuiz;
  for (let section = 1; section <= 3; section++) {
    const ref = refs["part_" + section];
    if (ref?.id) {
      const quiz = await read("/quizzes/" + ref.id + "/true/null");
      const part = quiz.parts?.find((item) => item.passage === section) ??
        (quiz.parts?.length === 1 ? quiz.parts[0] : undefined);
      if (!part) throw new Error("Missing passage " + section + " for quiz " + ref.id);
      parts.push(projectPart(ref, quiz, part, section));
    } else if (refs.full?.id) {
      fullQuiz ??= await read("/quizzes/" + refs.full.id + "/true/null");
      const part = fullQuiz.parts?.find((item) => item.passage === section);
      if (part) parts.push(projectPart(null, fullQuiz, part, section));
    }
  }
  if (!parts.length) throw new Error("No Reading passages for mock test " + test.id);
  return {
    id: test.id, title: readingTitle(detail.title ?? test.title), book: readingTitle(test.book), bookCode: detail.book_code ?? test.book_code,
    thumbnail: detail.thumbnail ?? test.thumbnail, fullQuizId: refs.full?.id ?? null, minutes: refs.full?.time ?? 60,
    parts,
  };
}

async function save(file, output) {
  const temporary = file + ".tmp";
  fs.writeFileSync(temporary, JSON.stringify(output, null, 2), "utf8");
  for (let attempt = 0; ; attempt++) {
    try {
      fs.renameSync(temporary, file);
      return;
    } catch (error) {
      if (attempt === 4 || (error.code !== "EPERM" && error.code !== "EBUSY")) throw error;
      await delay(100 * (attempt + 1));
    }
  }
}

async function refreshPassages([key, , label]) {
  const file = path.join(directory, "reading_" + key + ".json");
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  if (data.tests.length !== data.catalogCount || data.errors.length) throw new Error("Incomplete cache: " + key);

  const quizzes = new Map();
  let refreshed = 0;
  data.source = label;
  for (const test of data.tests) {
    test.title = readingTitle(test.title);
    test.book = readingTitle(test.book);
    for (const passage of test.parts) {
      if (!quizzes.has(passage.quizId)) {
        quizzes.set(passage.quizId, await read("/quizzes/" + passage.quizId + "/true/null"));
        await delay(100);
      }
      const part = quizzes.get(passage.quizId).parts?.find((item) => item.id === passage.passageId);
      if (!part) throw new Error("Missing passage " + passage.passageId + " in quiz " + passage.quizId);
      const content = passageContent(part);
      if (load(content)("body").text().trim().length < 1000) {
        throw new Error("Passage is still incomplete: " + passage.passageId);
      }
      passage.content = content;
      passage.title = readingTitle(passage.title);
      const sourceSets = new Map((part.question_sets ?? []).map((set) => [set.id, set]));
      for (const set of passage.questionSets) {
        set.title = readingTitle(set.title);
        const sourceQuestions = new Map((sourceSets.get(set.id)?.questions ?? []).map((question) => [question.id, question]));
        for (const question of set.questions) {
          const sourceQuestion = sourceQuestions.get(question.id);
          if (!sourceQuestion) throw new Error("Could not match source question " + question.id);
          question.title = readingTitle(question.title);
          question.locateInfo = readingLocateInfo(sourceQuestion.locate_info, part);
        }
      }
      refreshed++;
    }
  }
  await save(file, data);
  console.log(key + ": verified and refreshed " + refreshed + " complete passages");
}

async function collectSource([key, slug, label]) {
  const file = path.join(directory, "reading_" + key + ".json");
  const previous = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).tests : [];
  const cached = new Map(previous.map((test) => [test.id, test]));
  const discovered = await catalog(slug);
  const tests = [];
  const errors = [];
  for (const entry of discovered) {
    if (rateLimited) break;
    try {
      tests.push(cached.get(entry.id) ?? await collect(entry));
      console.log(key + " " + tests.length + "/" + discovered.length + " #" + entry.id);
    } catch (error) {
      errors.push({ id: entry.id, message: error.message });
    }
    await save(file, { key, source: label, catalogCount: discovered.length, tests, errors });
    await delay(120);
  }
  if (tests.length !== discovered.length) {
    console.error(key + " incomplete", JSON.stringify(errors));
    process.exitCode = 1;
  }
}

try {
  const collectMode = process.argv.includes("--refresh-passages") ? refreshPassages : collectSource;
  const outcomes = await Promise.allSettled(sources.map(collectMode));
  for (const outcome of outcomes) {
    if (outcome.status === "rejected") {
      console.error(outcome.reason.message);
      process.exitCode = 1;
    }
  }
} finally {
  await client.dispose();
}

