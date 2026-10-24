# evals

Behaviour tests for skills, run with [caliper](https://github.com/edonadei/caliper) (MIT). Each spec installs a skill next to its neighbours, sends real prompts to a real agent CLI, and checks two things separately: did the agent **pick** the skill (`activates:`), and did it **work** (`expect:` judged by a model, `assert:` checked in Python).

One spec per skill, named after it: `evals/<skill>.eval.yaml`. Fixtures live in `evals/fixtures/`.

## Run

Needs `uv` (or `pipx`) and an authenticated agent CLI (Claude Code by default). **Every run spends model tokens** - roughly one agent session per task per attempt.

```
uvx --from caliper-eval==0.19.1 caliper validate evals/learn-style.eval.yaml     # free, no model
uvx --from caliper-eval==0.19.1 caliper run evals/learn-style.eval.yaml --k 1    # iterate on the spec
uvx --from caliper-eval==0.19.1 caliper run evals/learn-style.eval.yaml --k 3 --ablate learn-style   # baseline without the skill
uvx --from caliper-eval==0.19.1 caliper run evals/learn-style.eval.yaml --k 3
uvx --from caliper-eval==0.19.1 caliper compare <ablated-run.json> learn-style
```

Add `--model codex` to measure the same skill on another harness.

## Reading the result
- A task that passes **with the skill ablated** does not need the skill: sharpen the task or the skill.
- An `activates:` miss is a `description` problem, not a body problem.
- Confirm a win or a regression at `--k 5` before acting on it.

Results land in `.caliper/` (gitignored). CI only runs `caliper validate`; model runs are manual because they cost money.
