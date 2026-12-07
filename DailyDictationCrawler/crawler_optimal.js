
const axios = require("axios");
const cheerio = require("cheerio");
const fs = require("fs");
const path = require("path");
const { once } = require("events");
const { finished } = require("stream/promises");

const BASE_URL = "https://dailydictation.com";
const LIST_URL = `${BASE_URL}/exercises/ielts-listening`;

const OUTPUT_FILE = path.join(__dirname, "lessons-optimized.json");
const TEMP_FILE = OUTPUT_FILE + ".tmp";

const sleep = ms =>
    new Promise(resolve => setTimeout(resolve, ms));

// =====================================
// 1. CONFIGURATION
// =====================================

// Chỉ giữ những thuộc tính này trong lesson
const LESSON_FIELDS = [
    "lessonId",
    "lessonName",
    "audioSrc",
    "speechToTextLangCode",
    "challenges"
];

// Chỉ giữ những thuộc tính này trong challenge
const CHALLENGE_FIELDS = [
    "id",
    "position",
    "content",
    "defaultInput",
    "jsonContent",
    "solution",
    "audioSrc",
    "timeStart",
    "timeEnd"
];

// Các array này sẽ được format trên một dòng
const COMPACT_ARRAYS = new Set([
    "jsonContent",
    "solution"
]);

const client = axios.create({
    timeout: 30000,
    headers: {
        "User-Agent": "Mozilla/5.0"
    }
});

// =====================================
// 2. FILTER DATA
// =====================================

function pickFields(object, fields) {
    const result = {};

    for (const key of fields) {
        if (Object.prototype.hasOwnProperty.call(object, key)) {
            result[key] = object[key];
        }
    }

    return result;
}

function optimizeLesson(lesson) {
    return {
        ...pickFields(lesson, LESSON_FIELDS),

        challenges: Array.isArray(lesson.challenges)
            ? lesson.challenges.map(challenge =>
                pickFields(challenge, CHALLENGE_FIELDS)
            )
            : []
    };
}

// =====================================
// 3. CUSTOM JSON FORMATTER
// =====================================

function formatJson(value, depth = 0, compactArray = false) {
    const indent = "  ".repeat(depth);

    // Primitive values
    if (
        value === null ||
        typeof value !== "object"
    ) {
        return JSON.stringify(value);
    }

    // Array
    if (Array.isArray(value)) {
        if (value.length === 0) {
            return "[]";
        }

        // Compact array: [1, 2, 3]
        if (compactArray) {
            return (
                "[" +
                value.map(item =>
                    formatJson(item, depth + 1, true)
                ).join(", ") +
                "]"
            );
        }

        // Normal array
        return (
            "[\n" +
            value.map(item =>
                "  ".repeat(depth + 1) +
                formatJson(item, depth + 1)
            ).join(",\n") +
            "\n" + indent + "]"
        );
    }

    // Object
    const entries = Object.entries(value);

    if (entries.length === 0) {
        return "{}";
    }

    return (
        "{\n" +
        entries.map(([key, item]) => {
            const compact = COMPACT_ARRAYS.has(key);

            return (
                "  ".repeat(depth + 1) +
                JSON.stringify(key) +
                ": " +
                formatJson(item, depth + 1, compact)
            );
        }).join(",\n") +
        "\n" + indent + "}"
    );
}

// =====================================
// 4. GET ALL LESSON URLS
// =====================================

async function getLessonLinks() {
    console.log("Getting IELTS Listening lessons...");

    const response = await client.get(LIST_URL);
    const $ = cheerio.load(response.data);

    const links = new Set();

    $("a[href]").each((_, element) => {
        const href = $(element).attr("href");

        if (!href) return;

        try {
            const url = new URL(href, BASE_URL);

            if (
                url.hostname !== "dailydictation.com" ||
                !url.pathname.startsWith(
                    "/exercises/ielts-listening/"
                )
            ) {
                return;
            }

            let pathname = url.pathname.replace(/\/+$/, "");

            if (!pathname.endsWith("/listen-and-type")) {
                pathname += "/listen-and-type";
            }

            links.add(BASE_URL + pathname);

        } catch {
            // Ignore invalid URLs
        }
    });

    return [...links];
}

// =====================================
// 5. EXTRACT appGlobals
// =====================================

function extractAppGlobals(html) {
    const marker = "window.appGlobals";
    const markerIndex = html.indexOf(marker);

    if (markerIndex === -1) {
        throw new Error("window.appGlobals not found");
    }

    const equalIndex = html.indexOf("=", markerIndex);

    if (equalIndex === -1) {
        throw new Error("Assignment operator not found");
    }

    const startIndex = html.indexOf("{", equalIndex);

    if (startIndex === -1) {
        throw new Error("Object start not found");
    }

    let depth = 0;
    let inString = false;
    let quote = null;
    let escaped = false;

    for (let i = startIndex; i < html.length; i++) {
        const char = html[i];

        if (inString) {
            if (escaped) {
                escaped = false;
                continue;
            }

            if (char === "\\") {
                escaped = true;
                continue;
            }

            if (char === quote) {
                inString = false;
                quote = null;
            }

            continue;
        }

        if (
            char === '"' ||
            char === "'" ||
            char === "`"
        ) {
            inString = true;
            quote = char;
            continue;
        }

        if (char === "{") depth++;

        if (char === "}") {
            depth--;

            if (depth === 0) {
                const jsonString = html.substring(
                    startIndex,
                    i + 1
                );

                return JSON.parse(jsonString);
            }
        }
    }

    throw new Error("Incomplete appGlobals object");
}

// =====================================
// 6. FETCH LESSON
// =====================================

async function getLesson(url) {
    try {
        console.log("Fetching:", url);

        const response = await client.get(url);

        const appGlobals = extractAppGlobals(
            response.data
        );

        const lesson = optimizeLesson(appGlobals);

        console.log(
            `SUCCESS: ${lesson.lessonName}`
        );

        console.log(
            `Challenges: ${lesson.challenges.length}`
        );

        return lesson;

    } catch (error) {
        console.log("ERROR:", url);
        console.log(error.message);

        return null;
    }
}

// =====================================
// 7. SAVE PROGRESSIVELY
// =====================================

async function writeChunk(output, content) {
    if (!output.write(content)) {
        await once(output, "drain");
    }
}

// =====================================
// 8. MAIN
// =====================================

async function main() {
    let output;

    try {
        if (fs.existsSync(OUTPUT_FILE)) {
            throw new Error(
                "Output file already exists. Rename or remove it first."
            );
        }

        if (fs.existsSync(TEMP_FILE)) {
            throw new Error(
                "Temporary file already exists. Check it before running again."
            );
        }

        const links = await getLessonLinks();

        console.log(`Found ${links.length} lessons`);

        output = fs.createWriteStream(TEMP_FILE, {
            flags: "wx",
            encoding: "utf8"
        });

        const writeDone = finished(output);

        await writeChunk(output, "[\n");

        let savedCount = 0;

        for (let i = 0; i < links.length; i++) {
            console.log(
                `\n[${i + 1}/${links.length}]`
            );

            const lesson = await getLesson(links[i]);

            if (lesson) {
                if (savedCount > 0) {
                    await writeChunk(output, ",\n");
                }

                const formatted = formatJson(lesson, 1);

                await writeChunk(output, formatted);

                savedCount++;
            }

            await sleep(2000);
        }

        await writeChunk(output, "\n]\n");

        output.end();
        await writeDone;

        // Publish completed file only
        fs.renameSync(TEMP_FILE, OUTPUT_FILE);

        const size = fs.statSync(OUTPUT_FILE).size;

        console.log("\n================================");
        console.log("CRAWLING COMPLETED");
        console.log("Total lessons:", savedCount);
        console.log("Output:", OUTPUT_FILE);
        console.log(
            "File size:",
            (size / 1024 / 1024).toFixed(2),
            "MB"
        );
        console.log("================================");

    } catch (error) {
        if (output && !output.destroyed) {
            output.destroy();
        }

        console.error("\nFATAL ERROR:", error.message);
        console.log("Original data is not overwritten.");
    }
}

main();
