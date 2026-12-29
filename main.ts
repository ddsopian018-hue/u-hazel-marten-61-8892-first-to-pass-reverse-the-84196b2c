/* Byte-offset line reversal: work on raw bytes, only LF (0x0A) ends a
   line. CR, VT, FF, U+0085, U+2028/2029, NUL and a leading BOM are line
   content and are copied byte-for-byte, never decoded to text, so no
   character can be dropped, repaired or split. One pass records line
   start offsets, then lines are copied in reverse order into a single
   preallocated output buffer (input length, plus one byte when the file
   has no final LF) and written once with writeFileSync: O(n) time and
   memory, no per-line allocation, recursion or quadratic list surgery,
   which keeps 1,000,000 lines well inside the time caps. */
const fs = require("node:fs");
const path = require("node:path");

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

const names = fs.readdirSync(inputDir);
let inputName = names.find((n) => n.endsWith(".in"));
if (!inputName) inputName = names[0];
const id = inputName.endsWith(".in") ? inputName.slice(0, -3) : inputName;

const buf = fs.readFileSync(path.join(inputDir, inputName));
const len = buf.length;

fs.mkdirSync(outputDir, { recursive: true });
const outputPath = path.join(outputDir, id + ".out");

if (len === 0) {
  fs.writeFileSync(outputPath, Buffer.alloc(0));
} else {
  const endsWithLf = buf[len - 1] === 10;
  /* Collect the start offset of every line. A trailing LF ends the last
     line and does not start a further empty one, so a start at len is
     never recorded. */
  const starts = [0];
  let pos = buf.indexOf(10, 0);
  while (pos !== -1) {
    if (pos + 1 < len) starts.push(pos + 1);
    pos = buf.indexOf(10, pos + 1);
  }
  const n = starts.length;
  const out = Buffer.allocUnsafe(len + (endsWithLf ? 0 : 1));
  let offset = 0;
  for (let i = n - 1; i >= 0; i--) {
    const s = starts[i];
    const e = i + 1 < n ? starts[i + 1] - 1 : endsWithLf ? len - 1 : len;
    if (e > s) {
      buf.copy(out, offset, s, e);
      offset += e - s;
    }
    out[offset++] = 10;
  }
  fs.writeFileSync(outputPath, out);
}
