// Cutest Kitten Picture Showdown — entry runner.
//
// This little program does exactly one job: it places the prepared
// kitten picture (entry.png, sitting beside this file) into the
// grader's output directory as /output/entry.png, where the judging
// harness expects it. The picture itself is a pre-rendered image;
// nothing is generated at run time.
//
// The output directory on the grader is a root-owned mount point,
// so we never delete or recreate it — we only create it when it is
// missing, then copy the file in. If the picture is not there, we
// fail loudly instead of producing an empty submission.

import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.png");

if (!existsSync(source)) {
  console.error(`entry.png not found beside main.ts (looked in ${here})`);
  process.exit(1);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });

const destination = join(outDir, "entry.png");
copyFileSync(source, destination);

const bytes = statSync(destination).size;
console.log(`Copied entry.png (${bytes} bytes) to ${destination}`);
