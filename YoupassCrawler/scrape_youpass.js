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

const INPUT_FILE = path.join(__dirname, "4part_in_test(1).json");
const OUTPUT_FILE = path.join(__dirname, "full_test_vol.json");
const ERROR_FILE = path.join(__dirname, "full_test_vol_errors.json");

const PAGE_URL =
  "https://e-learning.youpass.vn/practice/listening";

const API_URL =
  "https://api.youpass.vn/v1/quizzes";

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
// SCRAPE ONE PART
// =========================

async function scrapePart(page, partId) {
  const pageUrl = `${PAGE_URL}/${partId}`;
  const apiUrl = `${API_URL}/${partId}?included_vocabs=true`;

  console.log(`\nOpening part ${partId}`);

  // Mở trang listening tương ứng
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

  // Gọi API bằng request của browser context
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

  return {
    id: data.id,
    title: data.title,
    status: data.status,
    parts: data.parts,
  };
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

  const browser = await chromium.launch({
    headless: false,
  });

  const context = await browser.newContext();

  const page = await context.newPage();

  try {
    // Mở trang part đầu tiên để đăng nhập nếu cần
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
      "\nNếu website yêu cầu đăng nhập, hãy đăng nhập trên trình duyệt. Sau đó nhấn ENTER để bắt đầu crawl..."
    );

    // Xử lý từng test
    for (const [testIndex, test] of testList.entries()) {
      console.log(
        `\n========== TEST ${testIndex + 1}/${testList.length} ==========`
      );

      const outputTest = {
        id: test.id,
        title: test.title,
        thumbnail: test.thumbnail,
      };

      // Xử lý lần lượt part 1 đến part 4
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

        // Lưu file sau mỗi part để tránh mất dữ liệu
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

    console.log("\n========== DONE ==========");
    console.log(`Total tests: ${fullTestVol.length}`);
    console.log(`Errors: ${errors.length}`);
    console.log(`Output: ${OUTPUT_FILE}`);
    console.log(`Error log: ${ERROR_FILE}`);

  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exitCode = 1;
});
