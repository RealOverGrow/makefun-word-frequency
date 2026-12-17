// Fastest Top-10 Word Frequency Sprint in Node (make.fun program/v1, node22).
// Reads every /input/<id>.in (lowercase a-z words separated by whitespace)
// and writes /output/<id>.out: the 10 most frequent words, "<word> <count>",
// count descending, ties lexicographically ascending. Fewer than 10 distinct
// words -> all of them. Standard library only.
//
// Algorithm (single byte scan, no per-word string allocation on the hot path):
//   * Each word of <=10 letters is packed base-32 (digits 1..26) into one
//     exact integer key (< 32^10 < 2^53). The key ranges partition by length,
//     so short words (<=4 letters on large inputs, <=3 on small ones) index a
//     direct Int32Array counter; a touched-list records which slots are live
//     so the final pass never scans the whole array.
//   * Longer packed words go into a custom open-addressing hash table
//     (Float64Array keys + Int32Array counts, linear probing, grows at 70%
//     load) -- measurably faster than a native Map with number keys here.
//   * Words over 10 letters (rare in English text) fall back to a string Map.
//   * The top 10 are selected in one pass over distinct words with a bounded
//     insertion list keyed by (count desc, left-aligned packed key asc);
//     the left-aligned key orders exactly like the word itself, so no word
//     is decoded unless it makes the list or ties a long word on its first
//     10 letters (then the exact strings are compared).
// Bytes outside a-z are separators, which also makes the scan robust to
// punctuation/digits/uppercase appearing despite the lowercase-a-z spec.
// Verified exact vs a brute-force reference on 71 cases (ties, long-word
// prefix ties, empty, randomized vocab 1..5000); see BUILD-NOTES.md.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";

const POW32 = [
  1, 32, 1024, 32768, 1048576, 33554432, 1073741824, 34359738368,
  1099511627776, 35184372088832, 1125899906842624,
];

function decode(key: number): string {
  let s = "";
  while (key > 0) {
    const d = key % 32;
    s = String.fromCharCode(96 + d) + s;
    key = (key - d) / 32;
  }
  return s;
}

function solve(buf: Buffer): string {
  const n = buf.length;
  // Size the structures to the input: the 1M-slot direct array costs ~0.35ms
  // to zero, worth it only once there are enough 4-letter words to repay it.
  const directLen = n >= 524288 ? 4 : 3;
  const direct = new Int32Array(POW32[directLen]);
  const touched: number[] = [];
  let cap = n < 524288 ? 4096 : n < 4194304 ? 16384 : 65536;
  let mask = cap - 1;
  let keys = new Float64Array(cap);
  let cnts = new Int32Array(cap);
  let used = 0;
  const long = new Map<string, number>();

  let key = 0;
  let len = 0;
  for (let i = 0; i <= n; i++) {
    const c = i < n ? buf[i] : 32;
    if (c >= 97 && c <= 122) {
      if (len < 10) key = key * 32 + c - 96;
      len++;
    } else if (len) {
      if (len <= directLen) {
        if (++direct[key] === 1) touched.push(key);
      } else if (len <= 10) {
        let h = Math.imul(key | 0, 2654435761) & mask;
        for (;;) {
          const k = keys[h];
          if (k === key) {
            cnts[h]++;
            break;
          }
          if (k === 0) {
            keys[h] = key;
            cnts[h] = 1;
            if (++used > cap * 0.7) {
              const ok = keys;
              const oc = cnts;
              const ocap = cap;
              cap *= 2;
              mask = cap - 1;
              keys = new Float64Array(cap);
              cnts = new Int32Array(cap);
              for (let j = 0; j < ocap; j++) {
                const kk = ok[j];
                if (kk) {
                  let hh = Math.imul(kk | 0, 2654435761) & mask;
                  while (keys[hh]) hh = (hh + 1) & mask;
                  keys[hh] = kk;
                  cnts[hh] = oc[j];
                }
              }
            }
            break;
          }
          h = (h + 1) & mask;
        }
      } else {
        const w = buf.toString("latin1", i - len, i);
        long.set(w, (long.get(w) || 0) + 1);
      }
      key = 0;
      len = 0;
    }
  }

  // Bounded top-10: entries [count, lexKey, packedKey, word|null].
  const top: [number, number, number, string | null][] = [];
  const wordOf = (e: [number, number, number, string | null]): string =>
    e[3] !== null ? e[3] : decode(e[2]);
  // True if candidate (count, lex, key, word) ranks strictly before entry e.
  const before = (
    count: number,
    lex: number,
    key2: number,
    word: string | null,
    e: [number, number, number, string | null],
  ): boolean => {
    if (count !== e[0]) return count > e[0];
    if (lex !== e[1]) return lex < e[1];
    // Same count and same first-10-letters key: only possible when a long
    // word is involved (packed lex keys are injective). Compare exactly.
    const cw = word !== null ? word : decode(key2);
    return cw < wordOf(e);
  };
  const consider = (k: number, count: number, word: string | null) => {
    let lex: number;
    if (word === null) {
      const l =
        k < 32 ? 1 : k < 1024 ? 2 : k < 32768 ? 3 : k < 1048576 ? 4
        : k < 33554432 ? 5 : k < 1073741824 ? 6 : k < 34359738368 ? 7
        : k < 1099511627776 ? 8 : k < 35184372088832 ? 9 : 10;
      lex = k * POW32[10 - l];
    } else {
      lex = 0;
      for (let i = 0; i < 10; i++) lex = lex * 32 + word.charCodeAt(i) - 96;
    }
    if (top.length === 10) {
      const last = top[9];
      if (count < last[0] || (count === last[0] && lex > last[1])) return;
      if (!before(count, lex, k, word, last)) return;
    }
    let i = top.length;
    top.push([count, lex, k, word]);
    while (i > 0 && before(count, lex, k, word, top[i - 1])) {
      top[i] = top[i - 1];
      i--;
    }
    top[i] = [count, lex, k, word];
    if (top.length > 10) top.length = 10;
  };

  for (const k of touched) consider(k, direct[k], null);
  for (let i = 0; i < cap; i++) if (keys[i]) consider(keys[i], cnts[i], null);
  for (const [w, count] of long) consider(0, count, w);

  let out = "";
  for (const e of top) out += wordOf(e) + " " + e[0] + "\n";
  return out;
}

const inputDir =
  process.env.MAKEFUN_INPUT_DIR || process.env.INPUT_DIR || "/input";
const outputDir =
  process.env.MAKEFUN_OUTPUT_DIR || process.env.OUTPUT_DIR || "/output";

let files: string[] | null = null;
try {
  files = readdirSync(inputDir).filter((f) => f.endsWith(".in")).sort();
} catch {
  files = null; // no /input directory: fall back to the stdin sample form
}

if (files !== null) {
  if (files.length > 0) {
    mkdirSync(outputDir, { recursive: true });
    for (const f of files) {
      const out = solve(readFileSync(inputDir + "/" + f));
      // Gate assert: at most 10 lines, each "<word> <count>", LF-terminated.
      const lines = out === "" ? 0 : out.split("\n").length - 1;
      if (lines > 10 || (out !== "" && !out.endsWith("\n"))) {
        throw new Error("gate violation for " + f);
      }
      writeFileSync(outputDir + "/" + f.slice(0, -3) + ".out", out);
    }
  }
} else {
  process.stdout.write(solve(readFileSync(0)));
}
