# Plain-language guide — start here if the other docs feel like jargon

## 1. What are we even talking about?

An **AI coding agent** is a program you run in your terminal or editor — Claude Code, Codex, Gemini CLI, GitHub Copilot, Cursor. You type "add a login page"; it reads your code, edits files, runs tests, and shows you the result. Inside each one is an **AI model** (the "brain": Claude, GPT, Gemini). The program around the brain — the part that reads files, runs commands, and remembers your preferences — is what I've been calling the **harness**. Think: *the model is the driver, the harness is the car.* You own five cars.

## 2. The problem we're solving

Every one of those five programs needs to be told the same things:
- how you like to work ("always run the tests before saying you're done")
- what your project is ("this is a FastAPI app, run `make test`")
- which extra abilities it should have ("you may talk to GitHub and to my database")

Each program stores these in **its own folder and its own file format**. So today you'd write your preferences five times, in five places, and they'd slowly drift apart. And when you stop working in one program and continue in another, the second one has **no idea what the first one did**.

The workspace fixes both: **write everything once, in one folder; a small script copies it into the shape each program wants. And every task leaves a written note for whoever picks it up next.**

## 3. The vocabulary — each term, with an everyday analogy

| Term | Plain meaning | Analogy |
|---|---|---|
| **Rules / instructions** | A text file the agent reads at the start of *every* conversation. Your standing orders. Files named `AGENTS.md` (most tools) or `CLAUDE.md` (Claude Code). | The employee handbook — always on the desk. |
| **Skill** | A folder with a `SKILL.md` file describing *how to do one specific thing* (e.g. "how to debug systematically"). The agent only opens it when the task matches. | A recipe card pulled from the box only when you're cooking that dish. |
| **MCP server** | A small program that gives the agent a new *ability*: talk to GitHub, query a database, open a browser, read docs. "MCP" is just the name of the plug standard all these tools agreed on. | A power-tool attachment. Same attachment fits every brand's drill. |
| **Subagent** | A named specialist the main agent can hand a sub-task to — "reviewer", "database expert" — with its own instructions and limited powers. | Calling a colleague over for a second opinion. |
| **Command** (slash command) | A saved prompt you trigger by typing `/something`, e.g. `/review`. | A speed-dial button. |
| **Hook** | "Whenever X happens, automatically run Y" — e.g. when a session ends, check whether the handoff note was written. | A door sensor that turns on the light. |
| **Permissions** | What the agent may do without asking you first (read files: yes; delete a folder: ask). | House rules for a guest. |
| **Frontmatter** | The few lines at the top of a markdown file between `---` marks, holding metadata like `description:`. | The label on the folder tab. |
| **Global** vs **project** | *Global* = settings that apply to you everywhere on this computer. *Project* = settings that live inside one codebase's folder and travel with it. | Your personal habits vs. this building's rules. |
| **Source of truth** / canonical | The *one* place you edit. Everything else is a copy made from it. | The master key; all others are cut from it. |
| **Generate** / **sync** | The step that reads the source of truth and writes the copies each program expects. | The photocopier. |
| **rulesync** | The specific open-source photocopier program we're planning to use. | The brand of photocopier. |
| **Profile** | A named preset: "for a Python web project, include these rules, these skills, these abilities." | A playlist. |
| **Handoff** / `handoffs/<branch>.md` | A structured note the agent writes before you switch tools or stop: what's done, what failed, what's next, how to check. One per branch; on `main` the root `HANDOFF.md` is the list of all branches. The next agent reads it first. | The shift-change note a nurse leaves for the next nurse. |
| **Cloud agent** | The same tools, but running on the vendor's servers against your GitHub repo — no install, works from a browser or phone. | Working from a hotel via the company's laptop instead of yours. |
| **Repo / clone / pull / push** | Git basics: a repo is a versioned folder; clone = download a copy; pull = get updates; push = upload yours. | Shared Dropbox folder with history. |

## 4. The folders, in plain words

Everything lives in one folder called `~/ai` (that's your home directory + `ai`, e.g. `C:\Users\Danny\ai`). It is a git repo on your private GitHub, so every computer has the same copy.

```
~/ai/
├── core/        Your handbook. Applies always, everywhere, in every tool.
├── library/     Extra chapters you don't always need (Python chapter, React chapter, Kubernetes chapter…).
├── profiles/    Playlists: "Python web project = these library chapters."
├── templates/   Blank forms: the starter files dropped into a new project.
├── engine/      The photocopier scripts: sync, init-project, regen, validate.
├── bootstrap/   The new-computer installer.
├── local/       Things that stay on THIS computer only: passwords, machine quirks. Not uploaded.
└── docs/        These explanations.
```

### Inside `core/` (the handbook)
```
core/
├── rules/        6 short text files: who you are, how to work, the handoff rule, quality bar, git habits, safety.
├── skills/       Recipe cards: handoff, planning, debugging, test-first, code review, how-to-write-a-recipe.
├── agents/       Specialist colleagues: reviewer, security reviewer, test writer, researcher.
├── commands/     Speed-dial buttons: /handoff /resume /plan /review /ship.
├── hooks/        Door sensors: "session ending? check the handoff note." "file edited? run the formatter."
├── mcp/          The list of power-tool attachments every project gets (GitHub, files, web docs).
├── permissions   House rules.
└── overrides/    Tiny tool-specific exceptions. Nearly empty. The only place a tool's name may appear.
```

### Inside `library/` (the extra chapters)
Same kinds of things as `core/` — rules, skills, agents, MCP attachments — but sorted by *when you'd want them*:
- `rules/task/` — how to do a *kind* of job: plan, debug, review, refactor, migrate…
- `rules/stack/` — how to write in a *language/framework*: Python, TypeScript, React…
- `rules/infra/` — how to touch *servers and cloud*: Docker, Kubernetes, Terraform, AWS…

## 5. The three scripts you'll actually type

| Script | When | What it does in plain words |
|---|---|---|
| `ai sync` | after installing on a computer; automatically at login | Copies `core/` into each installed tool's personal settings folder. Now every tool knows your handbook even in a random directory. |
| `ai init --profile python-api` | once per codebase | Drops the blank forms into the project, adds the "Python web" playlist chapters, then photocopies everything into the five tools' formats *inside the project folder*. You commit those files to git so they travel with the project. |
| `ai regen` | when you changed something and want the project to catch up | Re-runs the photocopier for this project. |

Plus two you type inside the agent: **`/handoff`** (write the shift note, commit it) and **`/resume`** (read the shift note, check it's still true, tell me where we are).

## 6. One story, start to finish

1. You install the workspace on your desktop: `install` → clone `~/ai` → put your API keys in `local/secrets.env` → `sync`.
2. You open your `billing-api` project and run `init-project --profile python-api`. The project now contains your handbook + Python chapters in every tool's format. You commit and push.
3. You open the project in **Claude Code** and say "add proration". It follows your handbook, uses the debugging recipe when a test fails, asks the database specialist to check the migration, and commits.
4. You type `/handoff`. It writes the branch's handoff file, `handoffs/<branch>.md`: done / failed / open questions / next steps / how to verify. Commits and pushes.
5. On your laptop that evening you `git pull`, open the same project in **Codex**, type `/resume`. Codex reads the note, re-runs the verify commands, and says "service logic done and green; endpoint wiring next — start?" Nothing re-explained.
6. From your phone you open the repo in Claude on the web and ask for a review. It reads the same committed handbook and note.
7. A month later you improve one rule in `~/ai/core/rules/30-quality.md`, push. Every computer picks it up at next login; each project picks it up the next time you run `regen` there.

That is the entire system. Everything else in the other docs is detail about *how* the photocopier does its job.
