# claude-mem-memory
Auto-managed memory store for claude-mem across Claude Code cloud sessions.
The repo root (`claude-mem.db`, `chroma/`, ...) is a snapshot written by `bootstrap/save.sh`
on each session's Stop hook, and restored at session start by the environment setup script.
Do not edit the root files by hand. `bootstrap/` holds the sync logic.
