export function prepareParts(parts) {
  let number = 1;
  return parts.map((part) => ({
    ...part,
    questionSets: part.questionSets.map((set) => ({
      ...set,
      questions: set.questions.map((question) => {
        const multiple = [set.type, question.type].some((type) => type?.includes("MULTIPLE_CHOICE_MANY"));
        const slots = multiple ? Math.max(2, set.maxSelections ?? 0) : 1;
        const firstNumber = number;
        const label = slots === 1 ? String(number) : `${number}–${number + slots - 1}`;
        number += slots;
        const options = question.options.length ? question.options : set.options;
        return { ...question, options, slots, label, firstNumber, choice: multiple || /CHOICE/.test(`${set.type} ${question.type}`) };
      }),
    })),
  }));
}

export function correctValues(question) {
  const explicit = [...(question.correctAnswers ?? []), question.correctAnswer].filter((item) => String(item ?? "").trim());
  return [...new Set(explicit.length ? explicit : question.options.filter((option) => option.correct).map((option) => option.code ?? option.text))];
}

export const normalizeReadingAnswer = (value) => String(value ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase();

export function gradeReadingAnswer(question, value) {
  const correct = correctValues(question);
  const submitted = (Array.isArray(value) ? value : [value]).filter((item) => normalizeReadingAnswer(item));
  const accepted = new Set(correct.map(normalizeReadingAnswer));
  const results = submitted.map((item) => accepted.size
    ? accepted.has(normalizeReadingAnswer(item)) ? "correct" : "incorrect"
    : undefined);
  const isCorrect = results.length > 0 && results.every((result) => result === "correct") &&
    (question.slots === 1 || submitted.length === accepted.size);
  return { correct, submitted, results, isCorrect };
}

export function listeningOptionLabel(option) {
  return option.text && option.text !== option.option
    ? [option.option, option.text.replace(/^\s*[A-Z]\.\s+/i, "")].filter(Boolean).join(". ")
    : option.option || option.text;
}

export function correctAnswerLabels(question) {
  const correctOptions = question.options.filter((option) => option.isCorrect);
  if (correctOptions.length) return correctOptions.map(listeningOptionLabel);

  let alternatives;
  try {
    alternatives = JSON.parse(question.correctAnswers ?? "null");
  } catch {
    alternatives = null;
  }

  const labels = Array.isArray(alternatives)
    ? alternatives.filter((value) => typeof value === "string" && value.trim()).map((value) => value.trim())
    : [];
  if (question.correctAnswer?.trim()) labels.unshift(question.correctAnswer.trim());
  return [...new Set(labels)];
}

export function normalizeListeningAnswer(value) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

const bandThresholds = [1, 2, 3, 4, 6, 8, 10, 13, 16, 20, 23, 27, 30, 33, 35, 37, 39];

export function practiceScoreLabel({ correct, total }) {
  if (!total) return "Chưa có điểm";
  const count = `${correct}/${total} câu đúng`;
  const step = bandThresholds.findLastIndex((threshold) => correct >= threshold);
  const band = step < 0 ? 0 : 1 + step / 2;
  return `${total === 40 ? "Band" : "Band quy đổi"} ${band.toFixed(1)} · ${count}`;
}

export function scoreReading(parts, answers) {
  let total = 0;
  let correct = 0;
  for (const part of parts) for (const set of part.questionSets) for (const question of set.questions) {
    total += question.slots;
    const { submitted, results } = gradeReadingAnswer(question, answers[question.id]);
    const matched = new Set(submitted.slice(0, question.slots)
      .filter((_, index) => results[index] === "correct").map(normalizeReadingAnswer));
    correct += matched.size;
  }
  return { correct, total };
}

export function scoreListening(questionSets, answers) {
  let total = 0;
  let correct = 0;
  for (const set of questionSets) for (const question of set.questions) {
    const options = question.options.filter((option) => option.isCorrect);
    const multiple = set.questionType?.includes("MULTIPLE_CHOICE_MANY") ||
      question.questionType?.includes("MULTIPLE_CHOICE_MANY") || options.length > 1;
    const slots = multiple ? Math.max(2, set.maxSelections ?? options.length) : 1;
    total += slots;
    const value = answers[question.id];
    const submitted = Array.isArray(value) ? value : [value];
    const unique = new Set(submitted.filter((answer) => answer != null && String(answer).trim()));
    if (options.length) {
      correct += Math.min(slots, options.filter((option) => unique.has(option.id)).length);
    } else {
      const accepted = new Set(correctAnswerLabels(question).map(normalizeListeningAnswer));
      const matched = new Set();
      for (const answer of unique) {
        const option = question.options.find(({ id }) => id === answer);
        const candidates = option ? [option.option, option.text, listeningOptionLabel(option)] : [answer];
        const key = candidates.filter((candidate) => candidate != null)
          .map((candidate) => normalizeListeningAnswer(String(candidate))).find((candidate) => accepted.has(candidate));
        if (key) matched.add(key);
      }
      correct += Math.min(slots, matched.size);
    }
  }
  return { correct, total };
}
