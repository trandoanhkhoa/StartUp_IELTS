
const axios = require("axios");
const cheerio = require("cheerio");
const fs = require("fs");
const path = require("path");

const BASE_URL = "https://dailydictation.com";
const LIST_URL = `${BASE_URL}/exercises/ielts-listening`;

const OUTPUT_FILE = path.join(__dirname, "lessons-full.json");

const sleep = ms =>
    new Promise(resolve => setTimeout(resolve, ms));

const client = axios.create({
    timeout: 30000,
    headers: {
        "User-Agent": "Mozilla/5.0"
    }
});

// =====================================
// 1. GET ALL LESSON URLS
// =====================================
async function getLessonLinks() {
    console.log("Getting IELTS Listening lessons...");

    const response = await client.get(LIST_URL);
    const $ = cheerio.load(response.data);

    const links = new Set();

    $("a[href]").each((_, element) => {
        const href = $(element).attr("href");

        if (!href) return;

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

        // Convert lesson URL to listen-and-type URL
        if (!pathname.endsWith("/listen-and-type")) {
            pathname += "/listen-and-type";
        }

        links.add(BASE_URL + pathname);
    });

    return [...links];
}

// =====================================
// 2. EXTRACT COMPLETE appGlobals OBJECT
// =====================================
function extractAppGlobals(html) {
    const marker = "window.appGlobals";
    const markerIndex = html.indexOf(marker);

    if (markerIndex === -1) {
        throw new Error("window.appGlobals not found");
    }

    const equalIndex = html.indexOf("=", markerIndex);

    if (equalIndex === -1) {
        throw new Error("Cannot find assignment operator");
    }

    const startIndex = html.indexOf("{", equalIndex);

    if (startIndex === -1) {
        throw new Error("Cannot find object start");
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

        if (char === "{") {
            depth++;
        }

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
// 3. GET COMPLETE DATA FROM EACH LESSON
// =====================================
async function getLesson(url) {
    try {
        console.log("Fetching:", url);

        const response = await client.get(url);

        const appGlobals = extractAppGlobals(
            response.data
        );

        console.log(
            `SUCCESS: ${appGlobals.lessonName}`
        );

        console.log(
            `Challenges: ${appGlobals.challenges?.length ?? 0}`
        );

        // Return the COMPLETE object without
        // removing or renaming any properties.
        return appGlobals;

    } catch (error) {
        console.log("ERROR:", url);
        console.log(error.message);

        return null;
    }
}

// =====================================
// 4. MAIN
// =====================================
async function main() {
    try {
        const links = await getLessonLinks();

        console.log(`Found ${links.length} lessons`);

        const allLessons = [];

        for (let i = 0; i < links.length; i++) {
            console.log(
                `\n[${i + 1}/${links.length}]`
            );

            const lesson = await getLesson(links[i]);

            if (lesson) {
                allLessons.push(lesson);

                // Save progressively so data is not
                // lost if a later request fails.
                fs.writeFileSync(
                    OUTPUT_FILE,
                    JSON.stringify(allLessons, null, 2),
                    "utf8"
                );
            }

            await sleep(2000);
        }

        console.log("\n================================");
        console.log("CRAWLING COMPLETED");
        console.log("Total lessons:", allLessons.length);
        console.log("Output:", OUTPUT_FILE);
        console.log("================================");

    } catch (error) {
        console.error("FATAL ERROR:", error.message);
    }
}

main();
