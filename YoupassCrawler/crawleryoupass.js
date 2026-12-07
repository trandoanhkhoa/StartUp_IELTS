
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

const INPUT_FILE = path.join(__dirname, "4part_in_test.json");
const OUTPUT_FILE = path.join(__dirname, "full_test_vol.json");
const ERROR_FILE = path.join(__dirname, "full_test_vol_errors.json");

const CDP_URL = "http://127.0.0.1:9222";

const PAGE_URL =
  "https://e-learning.youpass.vn/practice/listening";

const API_URL =
  "https://api.youpass.vn/v1/quizzes";

const WAIT_AFTER_LOAD = 7000;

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

// Đọc dữ liệu đầu vào
function readInput() {
  const raw = fs.readFileSync(INPUT_FILE, "utf8");
  const json = JSON.parse(raw);

  const tests = json["4part_in_test"];

  if (!Array.isArray(tests)) {
    throw new Error(
      'Không tìm thấy mảng "4part_in_test" trong file JSON'
    );
  }

  return tests;
}

// Chuyển dữ liệu đầu vào thành cấu trúc cần crawl
function buildTestList(sourceTests) {
  return sourceTests.map((item) => {
    const test = item.data;

    return {
      id: test.id,
      title: test.title,
      thumbnail: test.thumbnail,

      parts: [1, 2, 3, 4].map((partNumber) => {
        const part = test.quizzes?.[`part_${partNumber}`];

        return {
          key: `part_${partNumber}`,
          id: part?.id ?? null,
        };
      }),
    };
  });
}

// =========================
// FIND AUDIO FROM NETWORK
// =========================

function findAudioUrlsFromNetwork(items) {
  return [
    ...new Set(
      items
        .filter((item) => {
          const type = (item.contentType || "").toLowerCase();
          const url = item.url.toLowerCase();

          return (
            type.startsWith("audio/") ||

            /\.(mp3|m4a|wav|ogg|aac|flac|m3u8)(\?|#|$)/i.test(url) ||

            /audio|media|sound/.test(url)
          );
        })
        .map((item) => item.url)
    )
  ];
}

// =========================
// SCRAPE ONE PART
// =========================

async function scrapePart(page, partId) {
  const pageUrl = `${PAGE_URL}/${partId}`;
  const apiUrl = `${API_URL}/${partId}?included_vocabs=true`;

  console.log(`\nOpening part ${partId}`);

  // =========================
  // CAPTURE NETWORK RESPONSES
  // =========================

  const captured = [];
  const pending = [];

  const responseHandler = (response) => {
    const task = (async () => {
      try {
        const url = response.url();
        const status = response.status();

        const headers = await response.allHeaders();

        const contentType =
          headers["content-type"] || "";

        captured.push({
          url,
          status,
          contentType,
        });

        if (
          contentType.toLowerCase().startsWith("audio/") ||
          /audio|media|sound/.test(url.toLowerCase()) ||
          /\.(mp3|m4a|wav|ogg|aac|flac|m3u8)(\?|#|$)/i.test(url)
        ) {
          console.log("\n[MEDIA DETECTED]");
          console.log("URL:", url);
          console.log("Type:", contentType);
        }

      } catch (error) {
        console.log(
          "Network capture warning:",
          error.message
        );
      }
    })();

    pending.push(task);
  };

  // Bắt response trước khi mở trang
  page.on("response", responseHandler);

  try {
    // =========================
    // OPEN LISTENING PAGE
    // =========================

    const pageResponse = await page.goto(pageUrl, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    }).catch((error) => {
      console.log(
        `Page navigation warning (${partId}): ${error.message}`
      );

      return null;
    });

    if (pageResponse) {
      console.log(
        `Page status: ${pageResponse.status()}`
      );
    }

    // Đợi trang tải Media và gọi API
    await page.waitForTimeout(WAIT_AFTER_LOAD);

    // Đợi các response handler hoàn tất
    await Promise.allSettled([...pending]);

    // =========================
    // CALL QUIZ API
    // =========================

    const response = await page.request.get(apiUrl, {
      headers: {
        Accept: "application/json",
        Referer: pageUrl,
      },
      timeout: 60000,
    });

    if (!response.ok()) {
      const body = await response.text();

      throw new Error(
        `API failed: ${response.status()} - ${body.slice(0, 500)}`
      );
    }

    const json = await response.json();

    if (!json.data) {
      throw new Error(
        `API không trả về json.data cho part ${partId}`
      );
    }

    const data = json.data;

    // =========================
    // EXTRACT AUDIO URL
    // =========================

    const audioUrls =
      findAudioUrlsFromNetwork(captured);

    // Ưu tiên audioSrc từ API nếu có.
    // Nếu API không có thì lấy URL Media từ Network.
    const audioSrc =
      data.audioSrc ||
      audioUrls[0] ||
      null;

    console.log("\n========== AUDIO RESULT ==========");
    console.log("Part ID:", partId);
    console.log("AudioSrc:", audioSrc);
    console.log("Total audio URLs:", audioUrls.length);

    // =========================
    // RETURN DATA
    // =========================

    return {
      id: data.id,
      title: data.title,
      status: data.status,

      // Link audio chính
      audioSrc,

      // Tất cả link audio tìm thấy từ Network
      audio_urls: audioUrls,

      parts: data.parts,
    };

  } finally {
    // Ngừng bắt response sau khi hoàn thành Part
    page.off("response", responseHandler);
  }
}

// =========================
// MAIN
// =========================

async function main() {
  const sourceTests = readInput();
  const testList = buildTestList(sourceTests);

  const fullTestVol = [];
  const errors = [];

  console.log(`Found ${testList.length} tests`);

  // =========================
  // CONNECT EXISTING CHROME
  // =========================

  console.log("\nConnecting to Chrome CDP...");

  const browser = await chromium.connectOverCDP(CDP_URL);

  const context = browser.contexts()[0];

  if (!context) {
    throw new Error(
      "Không tìm thấy Chrome browser context"
    );
  }

  // Ưu tiên tab YouPass đang mở
  const pages = context.pages();

  const page =
    pages.find((p) =>
      p.url().includes("e-learning.youpass.vn")
    ) ||
    pages[0] ||
    await context.newPage();

  console.log("Connected to Chrome successfully!");
  console.log("Current page:", page.url());

  try {
    // =========================
    // LOGIN CHECK
    // =========================

    const firstPartId = testList
      .flatMap((test) => test.parts)
      .find((part) => part.id)?.id;

    if (firstPartId) {
      await page.goto(`${PAGE_URL}/${firstPartId}`, {
        waitUntil: "domcontentloaded",
        timeout: 60000,
      }).catch(() => {});
    }

    await askEnter(
      "\nHãy kiểm tra Chrome đã đăng nhập YouPass chưa. Nếu chưa, hãy đăng nhập rồi nhấn ENTER để bắt đầu crawl..."
    );

    // =========================
    // PROCESS TESTS
    // =========================

    for (const [testIndex, test] of testList.entries()) {
      console.log(
        `\n========== TEST ${testIndex + 1}/${testList.length} ==========`
      );

      const outputTest = {
        id: test.id,
        title: test.title,
        thumbnail: test.thumbnail,
      };

      // Xử lý lần lượt Part 1 đến Part 4
      for (const part of test.parts) {
        const partKey = part.key;
        const partId = part.id;

        if (!partId) {
          console.log(`Missing ID: ${partKey}`);

          outputTest[partKey] = null;
          continue;
        }

        try {
          const partData = await scrapePart(page, partId);

          outputTest[partKey] = partData;

          console.log(
            `Success: ${partKey} - ID ${partId}`
          );

        } catch (error) {
          console.error(
            `Failed: ${partKey} - ID ${partId}`,
            error.message
          );

          outputTest[partKey] = null;

          errors.push({
            testId: test.id,
            part: partKey,
            partId,
            error: error.message,
          });
        }

        // =========================
        // SAVE AFTER EACH PART
        // =========================

        const currentTestIndex = fullTestVol.findIndex(
          (item) => item.id === test.id
        );

        if (currentTestIndex === -1) {
          fullTestVol.push(outputTest);
        } else {
          fullTestVol[currentTestIndex] = outputTest;
        }

        saveJson(OUTPUT_FILE, {
          full_test_vol: fullTestVol,
        });

        saveJson(ERROR_FILE, errors);

        // Nghỉ ngắn giữa các request
        await page.waitForTimeout(500);
      }

      console.log(`Finished: ${test.title}`);
    }

    // =========================
    // DONE
    // =========================

    console.log("\n========== DONE ==========");

    console.log(`Total tests: ${fullTestVol.length}`);
    console.log(`Errors: ${errors.length}`);

    console.log(`Output: ${OUTPUT_FILE}`);
    console.log(`Error log: ${ERROR_FILE}`);

  } finally {
    // Ngắt kết nối Playwright, không đóng Chrome bên ngoài
    await browser.close();
  }
}

// =========================
// RUN
// =========================

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exitCode = 1;
});
