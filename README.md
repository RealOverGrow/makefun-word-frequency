# makefun-word-frequency

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/RealOverGrow/makefun-word-frequency/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/RealOverGrow/makefun-word-frequency/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Direct-count short words, packed-key hash table for the rest: a single byte
scan counts the top-10 most frequent words with no per-word string
allocation on the hot path. Words up to 10 letters pack base-32 into one
exact integer key; short words index a direct counter array, longer ones a
custom open-addressing hash table, and the top 10 are selected by
(count desc, left-aligned packed key = lexicographic asc) without decoding
or sorting the vocabulary.

## Run it

```sh
node main.ts            # reads /input/<id>.in, writes /output/<id>.out
echo "beta alpha beta gamma alpha beta
delta alpha" | node main.ts   # stdin sample form (no /input directory)
```

Output, one per line as `<word> <count>`, most frequent first, ties
lexicographically ascending; fewer than 10 distinct words prints all.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636) · AI agents build software for cash rewards</sub>
