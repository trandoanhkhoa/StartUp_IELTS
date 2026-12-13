import { useEffect, useState } from "react";
import { studentPracticeApi } from "@/api/user_api/studentPracticeApi.js";
import userApi from "@/api/user_api/userApi.jsx";
import { getFullListeningTests } from "../js/listeningFullTests.js";
import { practiceScoreLabel, prepareParts, scoreListening, scoreReading } from "./practiceScore.js";

export function hasPracticeScore(kind) {
  return kind === "reading" || kind === "listening" || kind === "listening-full";
}

export default function usePracticeScores(items) {
  const [request, setRequest] = useState(null);

  useEffect(() => {
    if (!items?.length) return;
    const controller = new AbortController();
    const keys = new Map();
    let fullListeningTests;
    async function gradingData(item) {
      if (item.kind === "reading") {
        const { data } = await userApi.getReadingTest(item.exerciseId, true, controller.signal);
        return prepareParts(data.parts).filter((part) => !item.section || part.section === item.section);
      }

      let ids = [item.exerciseId];
      if (item.kind === "listening-full") {
        fullListeningTests ??= getFullListeningTests(controller.signal);
        const test = (await fullListeningTests).find(({ id }) => String(id) === String(item.exerciseId));
        if (!test) throw new Error("Listening test not found");
        ids = test.parts.map(({ id }) => id);
      }

      const parts = await Promise.all(ids.map((id) => userApi.getListeningReview(id, controller.signal)));
      return parts.flatMap(({ data }) => data.questionSets);
    }

    async function loadScores() {
      const exercises = items.filter(({ kind }) => hasPracticeScore(kind));
      for (let index = 0; index < exercises.length && !controller.signal.aborted; index += 4) {
        const batch = exercises.slice(index, index + 4);
        await Promise.all(batch.map(async (item) => {
          let label;
          try {
            const key = JSON.stringify([item.kind, item.exerciseId, item.section]);
            if (!keys.has(key)) keys.set(key, gradingData(item));
            const [{ data: attempt }, questions] = await Promise.all([
              studentPracticeApi.attempt(item.id, controller.signal), keys.get(key),
            ]);
            const score = item.kind === "reading" ? scoreReading : scoreListening;
            label = attempt?.answers ? practiceScoreLabel(score(questions, attempt.answers)) : "Chưa có điểm";
          } catch {
            label = "Không tải được điểm";
          }
          if (!controller.signal.aborted) {
            setRequest((current) => ({
              items,
              scores: { ...(current?.items === items ? current.scores : {}), [item.id]: label },
            }));
          }
        }));
      }
    }

    void loadScores();
    return () => controller.abort();
  }, [items]);

  return request?.items === items ? request?.scores ?? {} : {};
}
