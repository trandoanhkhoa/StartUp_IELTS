export const readingLocationHighlight = "reading-answer-location";

function words(text) {
  return Array.from(String(text ?? "").matchAll(/[\p{L}\p{M}\p{N}]+/gu), (match) => ({
    value: match[0].normalize("NFC").toLocaleLowerCase(),
    start: match.index,
    end: match.index + match[0].length,
  }));
}

export function findReadingRanges(element, snippets, alternatives) {
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const tokens = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    tokens.push(...words(node.nodeValue).map((word) => ({ ...word, node })));
  }

  function matchRanges(phrase, unique) {
    const target = words(phrase).map(({ value }) => value);
    if (!target.length) return [];
    const starts = [];
    for (let start = 0; start <= tokens.length - target.length; start++) {
      if (!target.every((word, offset) => tokens[start + offset].value === word)) continue;
      starts.push(start);
      if (unique && starts.length > 1) return [];
      if (!unique) break;
    }
    return starts.map((start) => {
      const first = tokens[start];
      const last = tokens[start + target.length - 1];
      const range = element.ownerDocument.createRange();
      range.setStart(first.node, first.start);
      range.setEnd(last.node, last.end);
      return range;
    });
  }

  const sourceRanges = snippets.flatMap((snippet) => matchRanges(snippet, false));
  if (sourceRanges.length) return sourceRanges.sort((a, b) => a.compareBoundaryPoints(Range.START_TO_START, b));

  for (const term of [...alternatives].sort((a, b) => b.length - a.length)) {
    const ranges = matchRanges(term, true);
    if (ranges.length) return ranges;
  }
  return [];
}

