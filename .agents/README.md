# Agent setup

Everything AI-tool related lives in `.agents/`.

```
.agents/
├── skills/                        project skills, SKILL.md per folder
│   ├── ftc-robot-code/            writing teleop / OpMode code
│   ├── ftc-build-deploy/          Gradle build, test, deploy
│   ├── ftc-autonomous-pathing/    Pedro Pathing autos and tuning
│   └── ftc-git-checkpoints/       commit + push rules
├── commands/checkpoint.md         checkpoint flow prompt
└── opencode/plugins/ftc-gradle/   OpenCode `gradle` tool (sets JAVA_HOME)
```

Rules for every agent and human are in `AGENTS.md`.

## How each tool finds the rules and skills

| Tool | Instructions | Skills |
|---|---|---|
| OpenCode | `AGENTS.md`, `opencode.json` | `.agents/skills/` |
| Qwen Code 1.0 | `AGENTS.md` (default) | `.agents/skills/` |
| Codex | `AGENTS.md` | `.agents/skills/` |
| Cursor | `AGENTS.md` | `.agents/skills/` |
| Copilot | `AGENTS.md` | `.agents/skills/` |
| Gemini CLI | `GEMINI.md` imports `AGENTS.md` | `.agents/skills/` |
| Claude Code | `CLAUDE.md` imports `AGENTS.md` | read `.agents/skills/` when needed |

Do not add more root dot-folders. Put new skills here; no copies to keep in sync.
