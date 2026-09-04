# leetcode-score (`lcs`)

A production-ready CLI that evaluates your LeetCode / problem-solving ability using the OpenAI API. It does **not** only check correctness — it analyzes which topics a problem tests, how hard those concepts are in context, how well your solution demonstrates mastery, and aggregates that evidence into a durable skill profile.

```text
Question + Solution
        ↓
AI Evaluation (structured JSON)
        ↓
Immutable evaluation.json
        ↓
Aggregation Engine
        ↓
Current Skill Profile
```

Evaluations are **immutable observations**. Skill scores are always recalculated from history, so the scoring algorithm can evolve without re-paying for OpenAI calls.

---

## Features

- Interactive and non-interactive evaluation flows
- OpenAI **Structured Outputs** + **Zod** validation
- Topic taxonomy (data structures, algorithms, DP variants, graphs, SQL, concurrency, …)
- Per-topic mastery with relevance, difficulty, confidence, and anti-gaming controls
- Evidence scaling so one easy problem cannot yield a 100 score
- Duplicate / repeat-submission detection via problem fingerprints
- Permanent JSON storage under `~/.leetcode-score/`
- Aggregated skill profile and per-topic deep dives
- Export to JSON or CSV
- Colored terminal UX

---

## Requirements

- Node.js 18+
- An OpenAI API key with access to a model that supports structured outputs (default: `gpt-4o`)

---

## Installation

```bash
# From the project root
npm install
npm run build

# Link globally (optional)
npm link

# Or run via npx/tsx during development
npm run dev -- --help
```

Binaries:

| Command | Alias |
|---------|--------|
| `leetcode-score` | `lcs` |

---

## API key setup

Never hard-code secrets. The CLI reads:

```bash
export OPENAI_API_KEY=sk-...
```

Optional storage override:

```bash
export LEETCODE_SCORE_DIR=/path/to/custom/storage
```

---

## Quick start

```bash
lcs init
export OPENAI_API_KEY=sk-...

lcs evaluate
# or
lcs evaluate --file solution.py --problem https://leetcode.com/problems/two-sum/

lcs score
lcs score dynamic-programming
lcs history
lcs show <evaluation-id>
```

---

## Configuration

Storage layout:

```text
~/.leetcode-score/
  config.json
  index.json
  evaluations/
    <uuid>.json
```

Default `config.json`:

```json
{
  "model": "gpt-4o",
  "temperature": 0,
  "storage_directory": "~/.leetcode-score",
  "display_scale": 100,
  "recency_half_life_days": 90,
  "evidence_scale": 5
}
```

Commands:

```bash
lcs config get
lcs config get model
lcs config set model gpt-4o-mini
lcs config set temperature 0
```

---

## CLI commands

```bash
lcs init
lcs evaluate
lcs evaluate --file solution.py
lcs evaluate --problem <url>
lcs evaluate -f sol.py -l python -t "Two Sum" --description "..." -y
lcs history
lcs history --limit 20
lcs show <evaluation-id>
lcs show <prefix> --full
lcs show <id> --json
lcs score
lcs score arrays
lcs score dynamic-programming
lcs topics
lcs topics --all
lcs export
lcs export --format csv
lcs export --format json --output scores.json --what scores
lcs config get model
lcs config set model gpt-4o
```

Aliases: `leetcode-score` and `lcs` are equivalent. `evaluate` also accepts `eval`.

### Interactive evaluate

```text
$ lcs evaluate

Problem URL:
> https://leetcode.com/problems/two-sum/

Language:
> Python

Paste solution.
Finish with Ctrl+D:

> def twoSum(nums, target):
>     ...
```

### Example result

```text
Two Sum
────────────────────────────

Correctness             100
Algorithm                92
Time Complexity          95
Space Complexity         80
Code Quality             88

Complexity
Time                    O(n)
Space                   O(n)

Topics
Hash Tables              90 × 0.95 relevance
Arrays                   85 × 0.80 relevance

Overall                  92 / 100

Saved evaluation:
01JXYZ...
```

---

## Scoring philosophy

### Per-evaluation (AI + local post-processing)

The model returns structured scores for:

- correctness, algorithmic reasoning, data structures
- time / space efficiency and optimality
- code quality, readability, edge cases
- topic relevance, mastery, difficulty, confidence
- difficulty dimensions (conceptual, implementation, optimization, …)
- errors (if any), solution style, and feedback

**Score weights are problem-specific** and must sum to 1. The CLI **recomputes** an overall solution score from those weights locally (`derived_solution_score`) rather than trusting a free-form number alone.

### Topic contribution

Each topic observation contributes evidence roughly as:

```text
contribution =
  mastery_score
  × relevance_weight
  × difficulty_weight
  × confidence
  × duplicate_evidence_multiplier
```

Recency is applied when aggregating (exponential half-life, default 90 days).

### Evidence / confidence scaling

Raw mastery is **not** shown raw. Displayed topic score:

```text
evidence_factor = 1 - exp(-effective_question_count / evidence_scale)
displayed_topic_score = raw_mastery_score × evidence_factor × display_scale
```

Default `evidence_scale = 5`. One perfect easy problem yields a modest displayed score; depth of practice raises the evidence factor toward 1.

### Anti-gaming

- Topics must come from a fixed taxonomy (comments naming “dynamic programming” do not invent topics).
- Problem **fingerprints** detect repeats; duplicate submissions get sharply reduced evidence multipliers (`1.0 → 0.25 → 0.1`).
- Claimed complexity in comments is not trusted over estimated complexity from code.
- Empty / unrelated code fails validation or scores poorly.

### Versioning

Every evaluation stores:

```json
{
  "schema_version": 1,
  "scoring_version": 1,
  "prompt_version": 1
}
```

Original AI evaluations are never destroyed when aggregation formulas change.

---

## Evaluation JSON schema (overview)

Each file under `evaluations/<uuid>.json` includes:

| Section | Purpose |
|---------|---------|
| `problem` | Title, URL, difficulty, summaries |
| `submission` | Language, code, optional time/notes |
| `analysis` | Dimension scores (correctness, quality, …) |
| `complexity` | Estimated vs optimal time/space |
| `topics[]` | relevance, mastery, difficulty, confidence, evidence |
| `difficulty_dimensions` | Multi-axis problem difficulty |
| `behavioral_metrics` / `solution_style` | Pattern use, over/under-engineering, … |
| `score_weights` | Question-specific weight vector (sums to 1) |
| `errors[]` | Classified failure modes |
| `overall` | Scores including `derived_solution_score` |
| `feedback` | Summary and practice recommendations |
| `duplicate_analysis` | Fingerprint + evidence multiplier |
| `model` | Provider, model name, prompt version |
| `derived` | Local contribution breakdown |

Scores are stored normalized **0.0–1.0**. The CLI displays them as **0–100** by default.

---

## Topic taxonomy

Canonical kebab-case topics live in `src/schemas/taxonomy.ts` as:

```ts
export const TOPICS = [
  "arrays",
  "strings",
  "hash-table",
  "dynamic-programming",
  // ...
] as const;
```

Extend the list in one place; the evaluator system prompt and Zod schema both use it.

---

## Architecture

```text
src/
  cli/           Entry point (Commander)
  commands/      init, evaluate, history, show, score, topics, export, config
  ai/            OpenAI client, system prompt, structured evaluator
  scoring/       Deterministic post-processing & weight validation
  schemas/       Zod schemas, taxonomy, config
  storage/       JSON evaluations + index + config
  aggregation/   Evidence math, topic scores, skill profile
  utils/         Paths, fingerprint, display, interactive prompts
  config/        Defaults
```

Pipeline:

```text
input → normalize problem → OpenAI structured output
  → Zod validate → post-process (weights, derived scores, fingerprint)
  → save evaluation.json → update index
```

```text
lcs score → load all evaluations → aggregate (no OpenAI)
```

---

## Development

```bash
npm install
npm run typecheck
npm test
npm run build
npm run dev -- score
```

### Tests

```bash
npm test                 # unit tests (no lifecycle)
npm run test:lifecycle   # full end-to-end user session (mock AI)
npm run test:all         # everything
```

**Unit tests** cover schema validation, evidence/aggregation, fingerprints, storage, and evaluator edge cases. OpenAI is mocked — no network required.

**Lifecycle test** (`npm run test:lifecycle`) simulates a real user across 20 problems + 1 duplicate resubmit:

```text
fresh profile → evaluate × 21 → store JSON → aggregate after each
  → duplicate Two Sum → immutability hashes → rebuild from files
  → restart recovery → real CLI (history/score/export)
```

- Uses an isolated temp dir (`/tmp/leetcode-score-test-*`), never `~/.leetcode-score`
- Default: `LCS_AI_MODE=mock` (deterministic fixture AI outputs through the full pipeline)
- Optional live API: `npm run test:lifecycle:openai` (requires `OPENAI_API_KEY`)

---

## Environment variables

| Variable | Description |
|----------|-------------|
| `OPENAI_API_KEY` | Required for live evaluation |
| `LEETCODE_SCORE_DIR` | Override default `~/.leetcode-score` |

---

## License

MIT

---

## Notes

- The default model is `gpt-4o`. Change with `lcs config set model <name>`.
- Temperature defaults to `0` for more stable structured judgments.
- `lcs score` is pure local computation over stored evaluations — free to re-run after scoring algorithm changes.
