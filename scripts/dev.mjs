// Launch `next dev` with a larger Node heap.
//
// Next's dev server renders routes in worker child processes. On heavy routes
// (the portal dashboard pulls in a large module graph) the default worker heap
// can be exhausted, which surfaces as:
//   "Jest worker encountered N child process exceptions, exceeding retry limit"
// and a 500. Workers inherit NODE_OPTIONS from this parent process, so raising
// the heap here fixes it. Cross-platform; no extra dependency.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const nextBin = require.resolve("next/dist/bin/next");

const child = spawn(
  process.execPath,
  [nextBin, "dev", ...process.argv.slice(2)],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --max-old-space-size=4096`.trim(),
    },
  }
);

child.on("exit", (code) => process.exit(code ?? 0));
