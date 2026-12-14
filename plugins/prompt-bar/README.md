# prompt-bar

One bar above the Claude Code prompt box, in the terminal and the Desktop app:

```
◑ ctx 42%  ◕ 5h 64%  ● 7d 91%  cache warm 59m  [Master prompt]
```

- **Rings**: how full the context window is, and how much of the 5-hour and
  7-day usage limits is used (green under 60%, yellow under 85%, red above).
  `–` until Claude Code has a reading (the limits show on a Claude subscription only).
- **Cache**: `warm Nm` with the minutes left before the prompt cache expires,
  or `cold`. The expiry is Claude Code's own (1 hour or 5 minutes after the
  last request, whichever TTL your session uses).
- **Master prompt**: rewrites the draft in your prompt box into a stronger,
  more ambitious prompt (one Opus call) and puts it back in the box, unsent.
  If you edit the draft while it runs, your edit is kept.

The bar reads Claude Code's own figures and makes no model calls; only a press
of Master prompt calls the model.

## Install

```
/plugin marketplace add FergiBaby/claude-mem-memory
/plugin install prompt-bar@prompt-bar-mods
```

Then restart Claude Code. Or, for one run from a local copy:
`claude --plugin-dir path/to/plugins/prompt-bar`.
