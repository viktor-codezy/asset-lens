const PLACEHOLDERS = new Set([
  "",
  "-",
  "--",
  "---",
  "n/a",
  "na",
  "none",
  "nil",
  "null",
  "tbc",
  "tbd",
  "?",
  "??",
  "unknown",
  "not available",
  "not applicable",
  "#n/a",
  "x",
  "không có",
  "không",
]);

/** Collapses whitespace and turns "N/A", "-" and similar into an empty string. */
export function cleanText(text: string | null | undefined): string {
  const collapsed = (text ?? "").replace(/[\u00a0\s]+/g, " ").trim();
  return PLACEHOLDERS.has(collapsed.toLowerCase()) ? "" : collapsed;
}

export function parseNumber(text: string): number {
  return Number(text.replace(/(\d),(\d{3})(?!\d)/g, "$1$2").replace(",", "."));
}

export function levenshteinDistance(left: string, right: string): number {
  let previousRow = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex++) {
    const currentRow = [leftIndex];
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex++) {
      const substitutionCost = left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1;
      currentRow.push(
        Math.min(
          (currentRow[rightIndex - 1] ?? 0) + 1,
          (previousRow[rightIndex] ?? 0) + 1,
          (previousRow[rightIndex - 1] ?? 0) + substitutionCost,
        ),
      );
    }
    previousRow = currentRow;
  }
  return previousRow[right.length] ?? 0;
}

export function capitalizeFirst(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
