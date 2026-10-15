/**
 * The curriculum file format.
 *
 * A world is one Markdown file: front matter for the module, then one `# `
 * heading per session, and optionally a `# Project` at the end that becomes an
 * assignment. Inside a session, `## Your turn`, `## Urdu` and `## Quiz` are the
 * only headings with meaning; everything above them is the lesson itself.
 *
 * Markdown is the source of truth because the person writing a course should be
 * able to write it in a text editor, with real code fences, and read it back
 * without a tool. Nothing here talks to a database: it turns text into data,
 * which is why it can be tested.
 *
 *   ---
 *   module: World 1 · Signal Belt
 *   position: 1
 *   summary: What the internet actually does when you open a page.
 *   outcomes:
 *     - Explain what happens when you type a web address
 *   ---
 *
 *   # Session 1 · Welcome
 *   summary: What we are building.
 *   minutes: 8
 *
 *   The lesson, in Markdown.
 *
 *   ## Your turn
 *   One task.
 *
 *   ## Urdu
 *   Aik do lines.
 *
 *   ## Quiz
 *   ### What does a browser send first?
 *   - [x] A request
 *   - [ ] A response
 *   > The browser asks and the server answers.
 */

const SECTIONS = {
  "your turn": "practice",
  practice: "practice",
  urdu: "urdu",
  "اردو": "urdu",
  quiz: "quiz",
};

class ParseError extends Error {}

/** A tiny front matter reader: `key: value` and `- item` lists. No YAML engine. */
function frontMatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!match) throw new ParseError("the file must start with front matter between --- lines");
  const data = {};
  let listKey = null;
  for (const raw of match[1].split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    const item = /^\s*-\s+(.*)$/.exec(line);
    if (item && listKey) {
      data[listKey].push(item[1].trim());
      continue;
    }
    const pair = /^([A-Za-z_]+):\s*(.*)$/.exec(line);
    if (!pair) throw new ParseError(`cannot read front matter line: ${line}`);
    const [, key, value] = pair;
    if (value === "") {
      listKey = key;
      data[key] = [];
    } else {
      listKey = null;
      data[key] = value.trim();
    }
  }
  return { data, rest: text.slice(match[0].length) };
}

/** Split a body into its `## ` sections, keeping the text before the first one. */
function splitSections(body) {
  const lines = body.split(/\r?\n/);
  const out = { lead: [], sections: {} };
  let current = null;
  for (const line of lines) {
    const heading = /^##\s+(.+?)\s*$/.exec(line);
    if (heading) {
      const name = SECTIONS[heading[1].trim().toLowerCase()];
      if (name) {
        current = name;
        out.sections[name] = out.sections[name] ?? [];
        continue;
      }
    }
    (current ? out.sections[current] : out.lead).push(line);
  }
  const text = (lines_) => (lines_ ?? []).join("\n").trim();
  return { lead: text(out.lead), practice: text(out.sections.practice), urdu: text(out.sections.urdu), quiz: text(out.sections.quiz) };
}

/**
 * Questions look like:
 *   ### Prompt
 *   - [x] right
 *   - [ ] wrong
 *   > why
 */
function parseQuiz(text, where) {
  if (!text) return null;
  const questions = [];
  let current = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const prompt = /^###\s+(.+)$/.exec(line);
    if (prompt) {
      current = { prompt: prompt[1].trim(), hint: null, explanation: null, options: [] };
      questions.push(current);
      continue;
    }
    if (!current) throw new ParseError(`${where}: quiz text before the first ### question`);
    const option = /^-\s*\[( |x|X)\]\s*(.+)$/.exec(line);
    if (option) {
      current.options.push({
        id: String.fromCharCode(97 + current.options.length),
        text: option[2].trim(),
        correct: option[1].toLowerCase() === "x",
      });
      continue;
    }
    const note = /^>\s*(.+)$/.exec(line);
    if (note) {
      const value = note[1].trim();
      if (/^hint:\s*/i.test(value)) current.hint = value.replace(/^hint:\s*/i, "");
      else current.explanation = current.explanation ? `${current.explanation} ${value}` : value;
      continue;
    }
    throw new ParseError(`${where}: cannot read quiz line: ${line}`);
  }
  for (const q of questions) {
    if (q.options.length < 2) throw new ParseError(`${where}: "${q.prompt}" needs at least two options`);
    if (q.options.length > 6) throw new ParseError(`${where}: "${q.prompt}" has more than six options`);
    if (!q.options.some((o) => o.correct)) throw new ParseError(`${where}: "${q.prompt}" has no correct option`);
  }
  return questions.length ? questions : null;
}

/** `summary:` and `minutes:` may sit directly under a session heading. */
function leadingMeta(body) {
  const meta = {};
  const lines = body.split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i++;
      continue;
    }
    const pair = /^(summary|minutes|quiz_title|quiz_xp|pass_percent|xp):\s*(.+)$/.exec(line);
    if (!pair) break;
    meta[pair[1]] = pair[2].trim();
    i++;
  }
  return { meta, body: lines.slice(i).join("\n").trim() };
}

const int = (value, fallback) => {
  const n = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(n) ? n : fallback;
};

/** Parse one world file into a module with its lessons and optional project. */
export function parseWorld(text, filename = "curriculum") {
  const { data, rest } = frontMatter(text);
  if (!data.module) throw new ParseError(`${filename}: front matter needs a module title`);

  const blocks = [];
  let currentTitle = null;
  let buffer = [];
  for (const line of rest.split(/\r?\n/)) {
    const heading = /^#\s+(.+?)\s*$/.exec(line);
    if (heading) {
      if (currentTitle !== null) blocks.push({ title: currentTitle, body: buffer.join("\n") });
      currentTitle = heading[1].trim();
      buffer = [];
    } else if (currentTitle !== null) {
      buffer.push(line);
    }
  }
  if (currentTitle !== null) blocks.push({ title: currentTitle, body: buffer.join("\n") });
  if (blocks.length === 0) throw new ParseError(`${filename}: no sessions found (expected "# Session 1 · Title")`);

  const lessons = [];
  let project = null;
  for (const block of blocks) {
    const where = `${filename} / ${block.title}`;
    const { meta, body } = leadingMeta(block.body);
    const parts = splitSections(body);

    if (/^project\b/i.test(block.title)) {
      project = {
        title: block.title.replace(/^project\s*[·:-]\s*/i, "").trim(),
        summary: meta.summary ?? null,
        instructions: parts.lead,
        xp_reward: int(meta.xp, 60),
      };
      continue;
    }

    const title = block.title.replace(/^session\s*\d+\s*[·:-]\s*/i, "").trim();
    const session = int(/^session\s*(\d+)/i.exec(block.title)?.[1], lessons.length + 1);
    const questions = parseQuiz(parts.quiz, where);
    lessons.push({
      session,
      title,
      summary: meta.summary ?? null,
      minutes: int(meta.minutes, null),
      body_md: parts.lead,
      practice_md: parts.practice || null,
      urdu_md: parts.urdu || null,
      quiz: questions
        ? {
            title: meta.quiz_title ?? "Check yourself",
            xp_reward: int(meta.quiz_xp, 10),
            pass_percent: int(meta.pass_percent, 70),
            questions,
          }
        : null,
    });
  }

  return {
    position: int(data.position, 1),
    title: data.module,
    summary: data.summary ?? null,
    outcomes: Array.isArray(data.outcomes) ? data.outcomes : [],
    lessons,
    project,
  };
}

export { ParseError };
