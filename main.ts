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

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_WIDTH = 1024;
const MAX_HEIGHT = 1024;
const MAX_BYTES = 1_048_576;

// Read the image's pixel dimensions from its header, using only the
// standard library. PNGs carry width/height in the IHDR chunk;
// JPEGs carry them in the SOF0/SOF1/SOF2 segment. Anything else is
// rejected, because the gate only accepts whole PNG or JPEG images.
function readDimensions(buffer: Buffer): { width: number; height: number } {
  if (
    buffer.length >= 24 &&
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e &&
    buffer[3] === 0x47 && buffer[4] === 0x0d && buffer[5] === 0x0a &&
    buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  }
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) {
        throw new Error("malformed JPEG: expected segment marker");
      }
      const marker = buffer[offset + 1];
      if (marker === 0xda) break; // start of scan: no SOF before it
      if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }
      const length = buffer.readUInt16BE(offset + 2);
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        return {
          height: buffer.readUInt16BE(offset + 5),
          width: buffer.readUInt16BE(offset + 7),
        };
      }
      offset += 2 + length;
    }
    throw new Error("JPEG has no SOF0/SOF1/SOF2 segment");
  }
  throw new Error("entry.png is neither a PNG nor a JPEG image");
}

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.png");

if (!existsSync(source)) {
  console.error(`entry.png not found beside main.ts (looked in ${here})`);
  process.exit(1);
}

// Validate the image against the bounty gate before copying it:
// at most 1024x1024 pixels and at most 1 MiB.
const sourceBytes = statSync(source).size;
if (sourceBytes > MAX_BYTES) {
  console.error(
    `entry.png is ${sourceBytes} bytes, over the 1 MiB (${MAX_BYTES} bytes) limit`,
  );
  process.exit(1);
}
const { width, height } = readDimensions(readFileSync(source));
if (width > MAX_WIDTH || height > MAX_HEIGHT) {
  console.error(
    `entry.png is ${width}x${height}, over the ${MAX_WIDTH}x${MAX_HEIGHT} limit`,
  );
  process.exit(1);
}
console.log(`entry.png validated: ${width}x${height}, ${sourceBytes} bytes`);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });

const destination = join(outDir, "entry.png");
copyFileSync(source, destination);

const bytes = statSync(destination).size;
console.log(`Copied entry.png (${bytes} bytes) to ${destination}`);
