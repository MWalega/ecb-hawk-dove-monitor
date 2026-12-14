/**
 * Split a speech into paragraphs. The ECB file has no line breaks, only runs of two or more
 * spaces where a paragraph or heading ended, so the result is approximate.
 */
export function splitParagraphs(text: string): string[] {
  return text
    .trim()
    .split(/\s{2,}/)
    .filter((paragraph) => paragraph !== "");
}
