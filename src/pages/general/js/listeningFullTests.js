import { useEffect, useState } from "react";
import userApi from "@/api/user_api/userApi.jsx";

export const fullListeningMinutes = 40;

export async function getFullListeningTests(signal) {
  const { data } = await userApi.getListeningAllParts(signal);
  const groups = new Map();

  for (const part of data) {
    if (part.testId == null) continue;
    if (!groups.has(part.testId)) {
      groups.set(part.testId, {
        id: part.testId,
        title: part.testTitle,
        source: part.source,
        parts: [],
      });
    }
    groups.get(part.testId).parts.push(part);
  }

  return Array.from(groups.values()).filter((test) => {
    test.parts.sort((first, second) => first.section - second.section);
    return test.parts.length === 4 && test.parts.every((part, index) => part.section === index + 1);
  });
}

export function useFullListeningTests() {
  const [result, setResult] = useState({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getFullListeningTests(controller.signal).then((tests) => {
      if (!controller.signal.aborted) setResult({ tests });
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ error: true });
    });
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setResult({});
    setAttempt((previous) => previous + 1);
  }

  return { ...result, retry };
}

