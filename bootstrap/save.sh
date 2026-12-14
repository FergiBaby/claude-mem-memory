#!/bin/bash
# Snapshot claude-mem memory into the sync repo. Invoked by the Stop hook.
export PATH="/opt/node22/bin:$PATH"
SRC="$HOME/.claude-mem"
R=$(cat "$HOME/.claude-mem-sync/repo-path" 2>/dev/null)
[ -n "$R" ] && [ -d "$R/.git" ] || exit 0
[ -f "$SRC/claude-mem.db" ] || exit 0
# flush SQLite WAL into the .db files so the snapshot is current
node --no-warnings -e '
  const{DatabaseSync}=require("node:sqlite"),fs=require("fs"),h=process.env.HOME;
  for(const f of ["claude-mem.db","work-view-reviews.db"]){const p=h+"/.claude-mem/"+f;
    if(fs.existsSync(p)){try{const d=new DatabaseSync(p);d.prepare("PRAGMA wal_checkpoint(TRUNCATE)").get();d.close()}catch(e){}}}
' 2>/dev/null
cd "$R" || exit 0
# mirror the durable set (clear first so deletions propagate); settings.json is never synced (holds local tokens)
rm -rf claude-mem.db work-view-reviews.db chroma corpora
for item in claude-mem.db work-view-reviews.db chroma corpora; do
  [ -e "$SRC/$item" ] && cp -a "$SRC/$item" ./
done
find chroma -name '*.lock' -delete 2>/dev/null
git add -A
git diff --cached --quiet && exit 0
git -c user.email="fergusonja@celts.crespi.org" -c user.name="FergiBaby" commit -q -m "memory snapshot $(date -u +%FT%TZ)"
git push -q origin HEAD:main 2>/dev/null || git push -q origin main 2>/dev/null
