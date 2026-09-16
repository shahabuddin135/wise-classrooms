/**
 * The bundled curriculum.
 *
 * `content/curriculum/*.md` is the source a person edits. `scripts/build-curriculum.mjs`
 * parses it into `curriculum.data.ts`, which is what the app imports, so no
 * Markdown parsing happens in a request and no files are read at runtime.
 *
 * Run `node scripts/build-curriculum.mjs` after editing the Markdown.
 */

export type CurriculumQuestion = {
  prompt: string;
  hint: string | null;
  explanation: string | null;
  options: { id: string; text: string; correct: boolean }[];
};

export type CurriculumQuiz = {
  title: string;
  xp_reward: number;
  pass_percent: number;
  questions: CurriculumQuestion[];
};

export type CurriculumLesson = {
  session: number;
  title: string;
  summary: string | null;
  minutes: number | null;
  body_md: string;
  practice_md: string | null;
  urdu_md: string | null;
  quiz: CurriculumQuiz | null;
};

export type CurriculumProject = {
  title: string;
  summary: string | null;
  instructions: string;
  xp_reward: number;
};

export type CurriculumWorld = {
  position: number;
  title: string;
  summary: string | null;
  outcomes: string[];
  lessons: CurriculumLesson[];
  project: CurriculumProject | null;
};

export type Curriculum = CurriculumWorld[];

/** What an import would create, for the confirmation step. */
export function curriculumSummary(curriculum: Curriculum) {
  const lessons = curriculum.reduce((n, w) => n + w.lessons.length, 0);
  const questions = curriculum.reduce(
    (n, w) => n + w.lessons.reduce((m, l) => m + (l.quiz?.questions.length ?? 0), 0),
    0
  );
  const quizzes = curriculum.reduce((n, w) => n + w.lessons.filter((l) => l.quiz).length, 0);
  const projects = curriculum.filter((w) => w.project).length;
  const quizXp = curriculum.reduce(
    (n, w) => n + w.lessons.reduce((m, l) => m + (l.quiz?.xp_reward ?? 0), 0),
    0
  );
  const projectXp = curriculum.reduce((n, w) => n + (w.project?.xp_reward ?? 0), 0);
  return { modules: curriculum.length, lessons, quizzes, questions, projects, quizXp, projectXp };
}
