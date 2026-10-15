/**
 * Just enough syntax colouring for a beginners' course.
 *
 * The course shows HTML, CSS, JavaScript, JSON, SQL, Python and shell commands. A full
 * highlighter would add a few hundred kilobytes to every page, because
 * Markdown is also rendered by the assistant panel that lives in the classroom
 * layout. This covers what the lessons use and nothing more.
 *
 * It returns plain tokens; the caller renders them as React text, so nothing
 * here can turn a code sample into markup.
 */

export type TokenKind = "plain" | "keyword" | "string" | "number" | "comment" | "tag" | "attr" | "fn" | "prop" | "punct";
export type Token = { kind: TokenKind; text: string };

type Rule = [RegExp, TokenKind];

const STRINGS: Rule[] = [
  [/"(?:\\.|[^"\\\n])*"/y, "string"],
  [/'(?:\\.|[^'\\\n])*'/y, "string"],
];

const JS: Rule[] = [
  [/\/\/[^\n]*/y, "comment"],
  [/\/\*[\s\S]*?\*\//y, "comment"],
  ...STRINGS,
  [/`(?:\\.|[^`\\])*`/y, "string"],
  [/\b\d+(?:\.\d+)?\b/y, "number"],
  [
    /\b(?:const|let|var|function|return|if|else|for|while|of|in|async|await|new|class|import|export|from|try|catch|finally|throw|true|false|null|undefined|typeof|this|break|continue|switch|case|default)\b/y,
    "keyword",
  ],
  [/[A-Za-z_$][\w$]*(?=\s*\()/y, "fn"],
  [/(?<=\.)[A-Za-z_$][\w$]*/y, "prop"],
  [/[{}()[\];,.]|=>/y, "punct"],
];

const HTML: Rule[] = [
  [/<!--[\s\S]*?-->/y, "comment"],
  [/<\/?[A-Za-z][\w-]*/y, "tag"],
  [/\/?>/y, "tag"],
  [/[A-Za-z_:][\w:.-]*(?==)/y, "attr"],
  ...STRINGS,
];

const CSS: Rule[] = [
  [/\/\*[\s\S]*?\*\//y, "comment"],
  ...STRINGS,
  [/@[a-z-]+/y, "keyword"],
  [/#[0-9a-fA-F]{3,8}\b/y, "number"],
  [/-?\d*\.?\d+(?:px|rem|em|%|vh|vw|s|ms|deg|fr)?\b/y, "number"],
  [/[a-z-]+(?=\s*:)/y, "prop"],
  [/[.#][A-Za-z_][\w-]*/y, "attr"],
  [/[{}();:,]/y, "punct"],
];

const JSON_RULES: Rule[] = [
  [/"(?:\\.|[^"\\\n])*"(?=\s*:)/y, "prop"],
  ...STRINGS,
  [/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y, "number"],
  [/\b(?:true|false|null)\b/y, "keyword"],
  [/[{}[\],:]/y, "punct"],
];

const SQL: Rule[] = [
  [/--[^\n]*/y, "comment"],
  [/'(?:''|[^'])*'/y, "string"],
  [/\b\d+(?:\.\d+)?\b/y, "number"],
  [
    /\b(?:select|from|where|order|by|group|insert|into|values|update|set|delete|create|table|join|left|on|and|or|not|null|as|desc|asc|limit|count|distinct|having|is|in)\b/iy,
    "keyword",
  ],
  [/\$\d+/y, "attr"],
  [/[(),;*]/y, "punct"],
];

const PYTHON: Rule[] = [
  [/#[^\n]*/y, "comment"],
  [/(?:[rRbBfFuU]{1,2})?("""|''')[\s\S]*?\1/y, "string"],
  [/(?:[rRbBfFuU]{1,2})?"(?:\\.|[^"\\\n])*"/y, "string"],
  [/(?:[rRbBfFuU]{1,2})?'(?:\\.|[^'\\\n])*'/y, "string"],
  [/\b\d+(?:\.\d+)?\b/y, "number"],
  [/@[A-Za-z_][\w.]*/y, "attr"],
  [
    /\b(?:and|as|assert|async|await|break|class|continue|def|del|elif|else|except|False|finally|for|from|global|if|import|in|is|lambda|None|nonlocal|not|or|pass|raise|return|True|try|while|with|yield)\b/y,
    "keyword",
  ],
  [/[A-Za-z_]\w*(?=\s*\()/y, "fn"],
  [/(?<=\.)[A-Za-z_]\w*/y, "prop"],
  // Any other name, whole, so a keyword is never found inside one.
  [/[A-Za-z_]\w*/y, "plain"],
  [/[{}()[\];,.:]/y, "punct"],
];

const SHELL: Rule[] = [
  [/#[^\n]*/y, "comment"],
  ...STRINGS,
  [/(?<=^|\n)\s*[a-z][\w-]*/y, "fn"],
  [/\s--?[a-zA-Z][\w-]*/y, "attr"],
];

const LANGS: Record<string, Rule[]> = {
  js: JS,
  javascript: JS,
  ts: JS,
  typescript: JS,
  jsx: JS,
  tsx: JS,
  html: HTML,
  xml: HTML,
  css: CSS,
  json: JSON_RULES,
  sql: SQL,
  py: PYTHON,
  python: PYTHON,
  sh: SHELL,
  bash: SHELL,
  shell: SHELL,
  text: [],
};

/** A display name for the language label on a code block. */
export const LANGUAGE_LABEL: Record<string, string> = {
  js: "JavaScript",
  javascript: "JavaScript",
  ts: "TypeScript",
  typescript: "TypeScript",
  jsx: "JSX",
  tsx: "TSX",
  html: "HTML",
  css: "CSS",
  json: "JSON",
  sql: "SQL",
  py: "Python",
  python: "Python",
  sh: "Terminal",
  bash: "Terminal",
  shell: "Terminal",
  text: "Text",
};

export function highlight(code: string, language: string | undefined): Token[] {
  const rules = LANGS[(language ?? "").toLowerCase()] ?? [];
  if (rules.length === 0) return [{ kind: "plain", text: code }];

  const tokens: Token[] = [];
  const push = (kind: TokenKind, text: string) => {
    const last = tokens[tokens.length - 1];
    if (last && last.kind === kind) last.text += text;
    else tokens.push({ kind, text });
  };

  let i = 0;
  // Guards against a pathological input: every rule consumes at least one
  // character or is skipped, so the loop always moves forward.
  while (i < code.length) {
    let matched = false;
    for (const [re, kind] of rules) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (m && m.index === i && m[0].length > 0) {
        push(kind, m[0]);
        i += m[0].length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      push("plain", code[i]!);
      i += 1;
    }
  }
  return tokens;
}
