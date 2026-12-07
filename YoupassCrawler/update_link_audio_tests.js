
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

// =========================
// CONFIG
// =========================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const INPUT_FILE = path.join(
  __dirname,
  "vol_youpass_collect_parts.json"
);

const OUTPUT_FILE = INPUT_FILE;

const PAGE_URL =
  "https://e-learning.youpass.vn/practice/listening";

const CDP_URL = "http://127.0.0.1:9222";

const WAIT_AFTER_LOAD = 7000;
const WAIT_BETWEEN_PARTS = 500;

// =========================
// HELPERS
// =========================

function askEnter(message) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(message, () => {
      rl.close();
      resolve();
    });
  });
}

function saveJson(filePath, data) {
  fs.writeFileSync(
    filePath,
    JSON.stringify(data, null, 2),
    "utf8"
  );
}

function readInput() {
  const raw = fs.readFileSync(INPUT_FILE, "utf8");
  const json = JSON.parse(raw);

  if (!Array.isArray(json.full_test_vol)) {
    throw new Error(
      'Không tìm thấy mảng "full_test_vol" trong file.'
    );
  }

  return json;
}

// Kiểm tra response có khả năng là audio
function isAudioResponse(url, contentType = "", resourceType = "") {
  const lowerUrl = url.toLowerCase();
  const lowerType = contentType.toLowerCase();

  if (lowerType.startsWith("audio/")) {
    return true;
  }

  if (resourceType === "media") {
    return true;
  }

  const audioExtensions = [
    ".mp3",
    ".m4a",
    ".wav",
    ".ogg",
    ".aac",
    ".flac",
    ".opus",
    ".weba",
    ".m3u8",
    ".mpd",
  ];

  try {
    const pathname = new URL(url).pathname.toLowerCase();

    if (audioExtensions.some((ext) => pathname.endsWith(ext))) {
      return true;
    }
  } catch {}

  if (
    lowerType.includes("mpegurl") ||
    lowerType.includes("dash+xml")
  ) {
    return true;
  }

  if (
    lowerUrl.includes("audio") ||
    lowerUrl.includes("sound")
  ) {
    return true;
  }

  return false;
}

// =========================
// GET AUDIO FROM ONE PART
// =========================

async function getAudioLinks(page, partId) {
  const pageUrl = `${PAGE_URL}/${partId}`;

  console.log(`\nOpening part ID: ${partId}`);

  const audioUrls = [];
  const pendingTasks = [];

  const responseHandler = (response) => {
    const task = (async () => {
      try {
        const url = response.url();

        const headers = await response
          .allHeaders()
          .catch(() => ({}));

        const contentType = headers["content-type"] || "";
        const resourceType = response.request().resourceType();

        if (
          isAudioResponse(url, contentType, resourceType) &&
          !audioUrls.includes(url)
        ) {
          audioUrls.push(url);

          console.log("\n[AUDIO FOUND]");
          console.log(url);
          console.log("Content-Type:", contentType);
        }
      } catch (error) {
        console.log("Response warning:", error.message);
      }
    })();

    pendingTasks.push(task);
  };

  // Bắt Network trước khi mở trang
  page.on("response", responseHandler);

  try {
    await page.goto(pageUrl, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });

    console.log(
      `Waiting ${WAIT_AFTER_LOAD / 1000}s...`
    );

    await page.waitForTimeout(WAIT_AFTER_LOAD);

    await Promise.allSettled([...pendingTasks]);

    return [...new Set(audioUrls)];

  } finally {
    page.off("response", responseHandler);
  }
}

// =========================
// MAIN
// =========================

async function main() {
  const json = readInput();
  const tests = json.full_test_vol;

  console.log("Total tests:", tests.length);

  // Kết nối Chrome đang chạy
  console.log("\nConnecting to Chrome:", CDP_URL);

  const browser = await chromium.connectOverCDP(CDP_URL);

  const contexts = browser.contexts();

  if (!contexts.length) {
    throw new Error("Không tìm thấy Chrome context.");
  }

  const context = contexts[0];
  const pages = context.pages();

  let page = pages.find((p) =>
    p.url().includes("youpass.vn")
  );

  if (!page) {
    page = pages[0] || await context.newPage();
  }

  try {
    console.log("Connected tab:", page.url());

    await askEnter(
      "\nHãy đảm bảo Chrome đã đăng nhập YouPass. Nhấn ENTER để bắt đầu..."
    );

    let totalParts = 0;
    let successParts = 0;
    let failedParts = 0;

    // Duyệt từng test
    for (const [testIndex, test] of tests.entries()) {
      console.log(
        `\n========== TEST ${testIndex + 1}/${tests.length} ==========`
      );

      console.log(test.title);

      // Duyệt part 1 đến part 4
      for (const partKey of [
        "part_1",
        "part_2",
        "part_3",
        "part_4",
      ]) {
        const part = test[partKey];

        if (!part || !part.id) {
          console.log(`${partKey}: Missing ID`);
          continue;
        }

        totalParts++;

        try {
          const audioUrls = await getAudioLinks(
            page,
            part.id
          );

          // Cập nhật vào đúng part
          part.audio_src = audioUrls[0] || "";
          part.audio_urls = audioUrls;

          if (audioUrls.length > 0) {
            successParts++;

            console.log(
              `SUCCESS ${partKey} - ID ${part.id}`
            );

            console.log(
              `Found ${audioUrls.length} audio URL(s)`
            );
          } else {
            failedParts++;

            console.log(
              `NO AUDIO FOUND: ${partKey} - ID ${part.id}`
            );
          }

        } catch (error) {
          failedParts++;

          console.error(
            `FAILED ${partKey} - ID ${part.id}:`,
            error.message
          );

          // Vẫn giữ cấu trúc dữ liệu
          part.audio_src = part.audio_src || "";
          part.audio_urls = part.audio_urls || [];
        }

        // Lưu file ngay sau mỗi part
        saveJson(OUTPUT_FILE, json);

        console.log("Saved:", OUTPUT_FILE);

        await page.waitForTimeout(WAIT_BETWEEN_PARTS);
      }
    }

    console.log("\n========== COMPLETED ==========");
    console.log("Total parts:", totalParts);
    console.log("Parts with audio:", successParts);
    console.log("Parts without audio:", failedParts);
    console.log("Output:", OUTPUT_FILE);

  } finally {
    // Chỉ ngắt kết nối Playwright
    await browser.close();
  }
}

main().catch((error) => {
  console.error("\nFatal error:", error);
  process.exitCode = 1;
});
