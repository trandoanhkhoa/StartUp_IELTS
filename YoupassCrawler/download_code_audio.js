
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// File JSON đầu vào
const jsonPath = path.join(__dirname, "4part_in_test.json");

// Folder lưu audio
const outputDir = path.join(__dirname, "audios");

if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}

// Đọc JSON
const data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
const tests = data["4part_in_test"];

// Thu thập audio URL
const audioUrls = new Set();

for (const test of tests) {
    const quizzes = test.data.quizzes;

    for (const part of ["part_1", "part_2", "part_3", "part_4"]) {
        const url = quizzes?.[part]?.audioSrc;

        if (url) {
            audioUrls.add(url);
        }
    }
}

console.log(`Tìm thấy ${audioUrls.size} audio cần tải.\n`);

async function downloadAudio(url, index) {
    const filename = path.basename(new URL(url).pathname) + ".mp3";
    const filePath = path.join(outputDir, filename);

    try {
        if (fs.existsSync(filePath)) {
            console.log(`[${index}] Đã tồn tại: ${filename}`);
            return;
        }

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const buffer = Buffer.from(await response.arrayBuffer());

        fs.writeFileSync(filePath, buffer);

        console.log(`[${index}] Thành công: ${filename}`);
    } catch (error) {
        console.error(`[${index}] Thất bại: ${url}`);
        console.error(`Lỗi: ${error.message}`);
    }
}

async function main() {
    let index = 1;

    for (const url of audioUrls) {
        await downloadAudio(url, index++);
    }

    console.log("\nHoàn tất tải audio!");
}

main();
