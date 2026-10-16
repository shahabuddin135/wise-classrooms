/**
 * A student's code as one fenced Markdown block, highlighted by its language.
 * The fence is longer than any run of backticks in the file, so nothing in it
 * can end the block early and be read as Markdown (or anything else).
 */
export function codeAsMarkdown(text: string, language: string): string {
  let longest = 0;
  for (const m of text.matchAll(/`+/g)) longest = Math.max(longest, m[0].length);
  const fence = "`".repeat(Math.max(3, longest + 1));
  return [`${fence}${language}`, text.replace(/\r?\n$/, ""), fence].join("\n");
}
