# Build notes — Fastest Top-10 Word Frequency Sprint in Node

Gate (requirements, verbatim essence): entrypoint `main.ts` at repo root
(node22, program/v1); description: read UTF-8 ASCII text from
`/input/<id>.in` (lowercase words a-z separated by whitespace), write the
top 10 most frequent words to `/output/<id>.out`, one per line
`<word> <count>`, count descending then word lexicographically ascending,
all words if fewer than 10 distinct; pass every hidden test under 0.75s,
standard library only, lowest total CPU wins. Entry fee: null (free).
Contender cut: 9 (final heat). Field at sweep time: 29,639 submissions,
iterated titles (v5/v7, packed-key hash tables) — a speed race, so this
build follows the measured winning archetype and was benchmarked against
naive baselines before a repo was created (Lesson 45).

## Algorithm

Single scan over the input Buffer. A word of <=10 letters packs base-32
(digits 1..26) into one exact integer key; key ranges partition by length,
so <=4-letter words (<=3 on inputs under 512 KiB, where zeroing the 1M-slot
array would not repay) index a direct Int32Array with a touched-list.
5–10-letter words use a custom open-addressing hash table
(Float64Array keys + Int32Array counts, linear probing, grow at 70%).
Words over 10 letters fall back to a string Map. Top-10 selection is a
bounded insertion pass over distinct words ordered by
(count desc, left-aligned packed key asc) — the left-aligned key orders
exactly like the word, so nothing is decoded or fully sorted; exact string
comparison only breaks first-10-letter prefix ties involving long words.
Bytes outside a-z are separators (robust beyond the lowercase-a-z spec).
`package.json` sets `"type": "module"` to avoid Node's module-syntax
reparse of main.ts.

## Correctness

71 cases vs a brute-force reference (regex tokenize + Map + full sort),
all exact: the public sample, empty/whitespace-only, single word, ties at
count 1 across 26 words, long-word prefix ties
(abcdefghij / abcdefghija / abcdefghijb), 5,000-letter words, punctuation /
digits / uppercase robustness, and 60 randomized corpora (vocab 1..5,000,
word lengths 1..14, mixed separators). Plus /input-mode: 3 files
(sample, empty, 20 MB) written to /output/<id>.out, all exact.

## Benchmarks (local, Node 24, this VM; medians of 3–5, in-process solve)

Synthetic corpora, 3M words each. Baselines: split+Map and slice+Map.

| corpus | size | split+Map | slice+Map | packed Map | this build |
|---|---|---|---|---|---|
| Zipf, 20k vocab | 20.7 MB | 1059 ms | 565 ms | 503 ms | ~331 ms |
| Zipf, 100 vocab | 17.2 MB | 753 ms | 333 ms | 284 ms | ~226 ms |
| Uniform, 200k vocab | 23.4 MB | 2200 ms | 1538 ms | 986 ms | ~481 ms |
| Zipf, 2k vocab | 20.0 MB | 1080 ms | 448 ms | 334 ms | ~230 ms |

Variants measured and rejected: regex match, Buffer.indexOf word jumps,
separator lookup table, interleaved key+count table, native Map counting.
Direct-array + custom hash was fastest on every corpus (2.3–4.6x the naive
split baseline). Absolute numbers are this VM only; the contender band is
not published, so competitiveness is claimed on algorithm class + the
measured margin over baselines, not on a known cut time.

End-to-end subprocess wall time (includes ~150 ms Node startup on this VM,
which the harness nets out against a null entry): zipf20k 529 ms,
small100 399 ms, big200k 778 ms, zipf2k 419 ms, 100 KB input 169 ms,
1 MB input 206 ms (medians). Read-only sandbox simulation (repo copy
chmod a-w, run from there): exit 0, sample.out written under the output
directory with the exact expected 4 lines.
