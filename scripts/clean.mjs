// Remove the Next.js build output before a production build.
// A stale/partial .next (e.g. after an interrupted or concurrent build on
// Windows) can leave a missing webpack vendor chunk, which makes `next start`
// throw MODULE_NOT_FOUND on every route (pages render unstyled 500s). Building
// from a clean directory avoids that.
import { rmSync } from "node:fs";

for (const dir of [".next"]) {
  rmSync(dir, { recursive: true, force: true });
}
console.log("Cleaned build output (.next).");
