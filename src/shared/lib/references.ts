/**
 * References pasted from a sheet or a message, read the way the API reads
 * them: split on line breaks, commas, semicolons, tabs or spaces; a number
 * Excel printed with decimals ("2537.0") is the reference "2537". The API is
 * the one that decides; this is for the live count and what is shown while it
 * answers.
 */
export function parseReferenceText(text: string): { skus: string[]; repeated: number } {
  const tokens = text
    .split(/[\s,;]+/)
    .map((token) => token.trim().replace(/^(\d+)\.0+$/, "$1"))
    .filter(Boolean);
  const skus = Array.from(new Set(tokens));
  return { skus, repeated: tokens.length - skus.length };
}
