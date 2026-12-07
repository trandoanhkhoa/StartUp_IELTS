
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Client } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DATABASE_URL = "postgresql://postgres:123456@localhost:5432/startup_ielts";

if (!DATABASE_URL) {
    throw new Error("Bạn chưa cấu hình biến môi trường DATABASE_URL.");
}

const jsonPath = path.join(__dirname, "vol_youpass_collect_parts.json");
const rawData = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
const tests = rawData.full_test_vol;

if (!Array.isArray(tests)) {
    throw new Error('Không tìm thấy mảng "full_test_vol" trong file JSON.');
}

const PARTS = ["part_1", "part_2", "part_3", "part_4"];
const BATCH_SIZE = 300;
const client = new Client({ connectionString: DATABASE_URL });

function jsonb(value) {
    return value == null ? null : JSON.stringify(value);
}

function countQuestions(passage) {
    return (passage.question_sets ?? []).reduce(
        (total, set) => total + (set.questions?.length ?? 0),
        0
    );
}

async function insertMany(table, columns, rows, batchSize = BATCH_SIZE) {
    if (rows.length === 0) return;

    for (let start = 0; start < rows.length; start += batchSize) {
        const batch = rows.slice(start, start + batchSize);
        const values = [];
        const placeholders = [];

        batch.forEach((row, rowIndex) => {
            const rowPlaceholders = row.map((value, colIndex) => {
                values.push(value);
                return `$${rowIndex * columns.length + colIndex + 1}`;
            });
            placeholders.push(`(${rowPlaceholders.join(", ")})`);
        });

        const sql = `
            INSERT INTO ${table} (${columns.join(", ")})
            VALUES ${placeholders.join(", ")}
        `;

        await client.query(sql, values);
    }
}

function buildRows() {
    const rows = {
        tests: [],
        quizzes: [],
        vocabGroups: [],
        vocabSegments: [],
        questionSets: [],
        questions: [],
        options: [],
    };

    for (const test of tests) {
        rows.tests.push([
            test.id,
            test.title ?? null,
            test.thumbnail ?? null,
            null,
            null,
            "VOL Collect",
        ]);

        for (const [partIndex, partName] of PARTS.entries()) {
            const quiz = test[partName];
            if (!quiz) continue;

            const passages = quiz.parts ?? [];
            const questionCount = passages.reduce(
                (total, passage) => total + countQuestions(passage),
                0
            );

            rows.quizzes.push([
                quiz.id,
                test.id,
                partName,
                null,
                null,
                passages[0]?.time ?? null,
                questionCount,
                partIndex + 1,
                passages[0]?.passage ?? partIndex + 1,
                quiz.title ?? null,
                test.thumbnail ?? null,
                quiz.audio_src ?? null,
            ]);

            for (const passage of passages) {
                for (const [groupIndex, group] of (passage.vocabs ?? []).entries()) {
                    rows.vocabGroups.push([
                        group.id,
                        quiz.id,
                        group.value ?? null,
                        group.skill ?? null,
                        group.created_at ?? null,
                        group.learning_status ?? null,
                        groupIndex,
                    ]);

                    for (const [segmentIndex, segment] of (group.children ?? []).entries()) {
                        rows.vocabSegments.push([
                            segment.id,
                            group.id,
                            segment.value ?? null,
                            segment.skill ?? null,
                            segment.created_at ?? null,
                            segment.learning_status ?? null,
                            segment.meta?.speaker ?? null,
                            segment.meta?.from ?? null,
                            segment.meta?.to ?? null,
                            segmentIndex,
                        ]);
                    }
                }

                for (const [setIndex, set] of (passage.question_sets ?? []).entries()) {
                    rows.questionSets.push([
                        set.id,
                        quiz.id,
                        set.title ?? null,
                        set.description ?? null,
                        // set.explain ?? null,
                        set.content ?? null,
                        set.question_type ?? null,
                        set.question_count ?? set.questions?.length ?? 0,
                        set.max_selections ?? null,
                        set.sort ?? setIndex + 1,
                    ]);

                    for (const [questionIndex, question] of (set.questions ?? []).entries()) {
                        rows.questions.push([
                            question.id,
                            set.id,
                            question.question_type ?? null,
                            question.title ?? null,
                            question.status == null ? null : String(question.status),
                            question.listen_from ?? null,
                            question.correct_answer ?? null,
                            jsonb(question.correct_answers ?? []),
                            question.text ?? null,
                            jsonb(question.locate_info),
                            question.sort ?? question.order ?? questionIndex + 1,
                        ]);

                        for (const [optionIndex, option] of (question.options ?? []).entries()) {
                            rows.options.push([
                                question.id,
                                option.option ?? null,
                                option.text ?? null,
                                option.is_correct ?? false,
                                optionIndex + 1,
                            ]);
                        }
                    }
                }
            }
        }
    }

    return rows;
}

async function main() {
    await client.connect();

    try {
        const rows = buildRows();
        const testIds = rows.tests.map(row => row[0]);

        console.log("Dữ liệu chuẩn bị import:");
        console.log("Listening tests:", rows.tests.length);
        console.log("Listening parts:", rows.quizzes.length);
        console.log("Vocabulary groups:", rows.vocabGroups.length);
        console.log("Transcript segments:", rows.vocabSegments.length);
        console.log("Question sets:", rows.questionSets.length);
        console.log("Questions:", rows.questions.length);
        console.log("Question options:", rows.options.length);

        await client.query("BEGIN");

        // Xóa dữ liệu cũ có cùng ID trước khi import.
        // ON DELETE CASCADE sẽ xóa dữ liệu bảng con.
        await client.query(
            "DELETE FROM listening_tests WHERE id = ANY($1::bigint[])",
            [testIds]
        );

        await insertMany(
            "listening_tests",
            ["id", "title", "thumbnail", "book_code", "status", "source"],
            rows.tests
        );

        await insertMany(
            "listening_quizzes",
            [
                "id", "test_id", "quiz_type", "type", "mock_test_type",
                "time", "question_count", "sort", "passage", "title",
                "thumbnail", "audio_src",
            ],
            rows.quizzes
        );

        await insertMany(
            "listening_vocab_groups",
            [
                "id", "quiz_id", "value", "skill",
                "created_at", "learning_status", "sort_order",
            ],
            rows.vocabGroups
        );

        await insertMany(
            "listening_vocab_segments",
            [
                "id", "vocab_group_id", "value", "skill", "created_at",
                "learning_status", "speaker", "time_from", "time_to", "sort_order",
            ],
            rows.vocabSegments
        );

        await insertMany(
            "listening_question_sets",
            [
                "id", "quiz_id", "title", "description", "content",
                "question_type", "question_count", "max_selections", "sort_order",
            ],
            rows.questionSets
        );

        await insertMany(
            "listening_questions",
            [
                "id", "question_set_id", "question_type", "title", "status",
                "listen_from", "correct_answer", "correct_answers", "text",
                "locate_info", "sort_order",
            ],
            rows.questions
        );

        await insertMany(
            "listening_question_options",
            ["question_id", "option", "text", "is_correct", "sort_order"],
            rows.options
        );

        await client.query("COMMIT");
        console.log("\nIMPORT HOÀN TẤT.");

    } catch (error) {
        await client.query("ROLLBACK");
        console.error("Import thất bại. Đã rollback toàn bộ transaction.");
        console.error(error);
        process.exitCode = 1;
    } finally {
        await client.end();
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
