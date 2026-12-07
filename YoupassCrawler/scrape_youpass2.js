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

const OUTPUT_FILE = path.join(__dirname, "full_test_vol.json");
const ERROR_FILE = path.join(__dirname, "full_test_vol_errors.json");

const PAGE_URL = "https://e-learning.youpass.vn/practice/listening";
const API_URL = "https://api.youpass.vn/v1/quizzes";

const CDP_URL = "http://127.0.0.1:9222";

const WAIT_AFTER_LOAD = 7000;
const WAIT_BETWEEN_PARTS = 500;

// =========================
// IDS
// =========================

const ids = [
  13358, 13359, 13360, 13361,
  13367, 13368, 13369, 13370,
  13376, 13377, 13378, 13379,
  13385, 13386, 13387, 13388,
  13394, 13395, 13396, 13397,
  13403, 13404, 13405, 13406,
  13412, 13413, 13414, 13415,
  13421, 13422, 13423, 13424,
  13430, 13431, 13432, 13433,
  13439, 13440, 13441, 13442,
  13448, 13449, 13450, 13451,
  13457, 13458, 13459, 13460,
  13500, 13502, 13504, 13506,
  13508, 13510, 13512, 13514,
  13869, 13871, 13873, 13875,
  13953, 13955, 13957, 13959
];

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

// Chia danh sách ID thành từng nhóm 4 part
function buildTestList(allIds) {
  if (allIds.length % 4 !== 0) {
    throw new Error(
      `Số lượng ID phải chia hết cho 4. Hiện tại có ${allIds.length} ID.`
    );
  }

  const tests = [];

  for (let i = 0; i < allIds.length; i += 4) {
    const testNumber = tests.length + 1;

    tests.push({
      id: null,
      title: `Listening - VOL Collect Test ${testNumber}`,
      thumbnail: null,

      parts: [
        { key: "part_1", id: allIds[i] },
        { key: "part_2", id: allIds[i + 1] },
        { key: "part_3", id: allIds[i + 2] },
        { key: "part_4", id: allIds[i + 3] },
      ],
    });
  }

  return tests;
}

// Nhận diện response có khả năng là audio
function isAudioResponse(url, contentType = "", resourceType = "") {
  const lowerUrl = url.toLowerCase();
  const lowerType = contentType.toLowerCase();
  const lowerResourceType = resourceType.toLowerCase();

  // Content-Type audio
  if (lowerType.startsWith("audio/")) {
    return true;
  }

  // Các định dạng audio phổ biến
  const audioExtensions = [
    ".mp3",
    ".m4a",
    ".wav",
    ".ogg",
    ".aac",
    ".flac",
    ".opus",
    ".weba",
    ".mp4",
    ".m3u8",
    ".mpd",
  ];

  try {
    const pathname = new URL(url).pathname.toLowerCase();

    if (audioExtensions.some((ext) => pathname.endsWith(ext))) {
      return true;
    }
  } catch {
    // URL không hợp lệ thì kiểm tra tiếp
  }

  // Streaming HLS / DASH
  if (
    lowerType.includes("mpegurl") ||
    lowerType.includes("vnd.apple.mpegurl") ||
    lowerType.includes("dash+xml")
  ) {
    return true;
  }

  // URL có từ khóa liên quan đến audio
  if (
    lowerUrl.includes("audio") ||
    lowerUrl.includes("sound")
  ) {
    return true;
  }

  // Request được trình duyệt nhận diện là media
  if (lowerResourceType === "media") {
    return true;
  }

  // Một số server dùng URL media nhưng không khai báo Content-Type
  if (lowerUrl.includes("/media/")) {
    return true;
  }

  return false;
}

// Loại bỏ URL trùng nhau
function uniqueUrls(items) {
  return [...new Set(items)];
}

// =========================
// SCRAPE ONE PART
// =========================

async function scrapePart(page, partId) {
  const pageUrl = `${PAGE_URL}/${partId}`;
  const apiUrl = `${API_URL}/${partId}?included_vocabs=true`;

  console.log(`\nOpening part ${partId}`);

  const audioUrls = [];
  const pendingTasks = [];

  // Theo dõi response từ Network
  const responseHandler = (response) => {
    const task = (async () => {
      try {
        const url = response.url();

        const headers = await response.allHeaders().catch(() => ({}));
        const contentType = headers["content-type"] || "";

        const resourceType = response.request().resourceType();

        if (isAudioResponse(url, contentType, resourceType)) {
          audioUrls.push(url);

          console.log(`\n[ AUDIO FOUND ] Part ${partId}`);
          console.log(`URL: ${url}`);
          console.log(`Content-Type: ${contentType || "unknown"}`);
          console.log(`Resource type: ${resourceType}`);
        }
      } catch (error) {
        console.log(
          `Audio detection warning: ${error.message}`
        );
      }
    })();

    pendingTasks.push(task);
  };

  // Gắn listener trước khi điều hướng
  page.on("response", responseHandler);

  try {
    // Mở trang listening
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
      console.log(`Page status: ${pageResponse.status()}`);
    }

    // Chờ website tải audio
    console.log(
      `Waiting ${WAIT_AFTER_LOAD / 1000}s for audio requests...`
    );

    await page.waitForTimeout(WAIT_AFTER_LOAD);

    // Đợi xử lý hết các response đã ghi nhận
    await Promise.allSettled([...pendingTasks]);

    // Ngừng nghe response trước khi gọi API lấy JSON
    page.off("response", responseHandler);

    // Lấy dữ liệu bài nghe từ API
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
    const collectedAudioUrls = uniqueUrls(audioUrls);

    // Ưu tiên URL audio có sẵn trong API
    const audioSrc =
      data.audio_src ||
      data.audioSrc ||
      collectedAudioUrls[0] ||
      "";

    console.log(`Audio URLs found: ${collectedAudioUrls.length}`);

    return {
      id: data.id,
      title: data.title,
      status: data.status,
      audio_src: audioSrc,
      audio_urls: collectedAudioUrls,
      parts: data.parts,
    };

  } finally {
    // Đảm bảo listener luôn được gỡ
    page.off("response", responseHandler);
  }
}

// =========================
// MAIN
// =========================

async function main() {
  const testList = buildTestList(ids);

  const fullTestVol = [];
  const errors = [];

  console.log(`Total IDs: ${ids.length}`);
  console.log(`Total tests: ${testList.length}`);

  // Kết nối Chrome đang chạy qua cổng 9222
  console.log(`\nConnecting to Chrome: ${CDP_URL}`);

  const browser = await chromium.connectOverCDP(CDP_URL);

  const contexts = browser.contexts();

  if (contexts.length === 0) {
    throw new Error(
      "Không tìm thấy Chrome context. Hãy kiểm tra Chrome đã mở bằng cổng 9222 chưa."
    );
  }

  // Dùng context hiện tại để giữ cookie và session đăng nhập
  const context = contexts[0];

  // Tìm tab YouPass đang mở
  const pages = context.pages();

  let page = pages.find((p) =>
    p.url().includes("youpass.vn")
  );

  if (!page) {
    page = pages[0] || await context.newPage();
  }

  try {
    console.log(`Connected tab: ${page.url()}`);

    // Mở part đầu tiên để đăng nhập nếu cần
    const firstPartId = ids[0];

    await page.goto(`${PAGE_URL}/${firstPartId}`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    }).catch((error) => {
      console.log(`Initial navigation warning: ${error.message}`);
    });

    await askEnter(
      "\nHãy kiểm tra Chrome đã đăng nhập YouPass chưa. Nếu cần, hãy đăng nhập rồi nhấn ENTER để bắt đầu crawl..."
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
            testTitle: test.title,
            part: partKey,
            partId,
            error: error.message,
          });
        }

        // Cập nhật test hiện tại trong mảng kết quả
        const currentTestIndex = fullTestVol.findIndex(
          (item) => item.title === test.title
        );

        if (currentTestIndex === -1) {
          fullTestVol.push(outputTest);
        } else {
          fullTestVol[currentTestIndex] = outputTest;
        }

        // Lưu sau mỗi part
        saveJson(OUTPUT_FILE, {
          full_test_vol: fullTestVol,
        });

        saveJson(ERROR_FILE, errors);

        await page.waitForTimeout(WAIT_BETWEEN_PARTS);
      }

      console.log(`Finished: ${test.title}`);
    }

    console.log("\n========== DONE ==========");
    console.log(`Total tests: ${fullTestVol.length}`);
    console.log(`Errors: ${errors.length}`);
    console.log(`Output: ${OUTPUT_FILE}`);
    console.log(`Error log: ${ERROR_FILE}`);

  } finally {
    // Ngắt kết nối Playwright với Chrome
    // Không chủ động đóng Chrome đang chạy bên ngoài
    await browser.close();
  }
}

main().catch((error) => {
  console.error("\nFatal error:", error);
  process.exitCode = 1;
});