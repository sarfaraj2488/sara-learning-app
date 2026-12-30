#!/bin/bash
# Runs on the hosting server from cron. No password or key: the repository is public.
#   branch main -> test site (colouring only)      branch live -> the real app
# A bad release is undone automatically. config.php, the database and page photos are never touched.
set -u
SRC="$HOME/sara-src"; WEB="$HOME/domains/gourfresh.net/public_html"; APP="$WEB/sara"; PREV="$HOME/sara-prev"
LOG="$HOME/sara-deploy.log"; URL="https://sara.gourfresh.net"
exec 9>"$HOME/.sara-deploy.lock"; flock -n 9 || exit 0
say() { echo "$(date '+%F %T') $*" >> "$LOG"; }
cd "$SRC" || exit 1
git fetch -q origin '+refs/heads/*:refs/remotes/origin/*' || { say "fetch failed"; exit 1; }
T=$(git rev-parse origin/main)
if [ "$T" != "$(cat "$HOME/.sara-test-version" 2>/dev/null)" ]; then
  git checkout -q --detach "$T" && rsync -a colour assets "$WEB/sara-test/" && echo "$T" > "$HOME/.sara-test-version" && say "test $T"
fi
L=$(git rev-parse origin/live 2>/dev/null) || exit 0
[ "$L" = "$(cat "$HOME/.sara-live-version" 2>/dev/null)" ] && exit 0
git checkout -q --detach "$L" || { say "checkout failed"; exit 1; }
for f in *.php lib/*.php tools/*.php; do [ -f "$f" ] && { php -l "$f" >/dev/null 2>&1 || { say "refused $L: error in $f"; echo "$L" > "$HOME/.sara-live-version"; exit 1; }; }; done
EX=(--exclude .git --exclude .gitignore --exclude README.md --exclude tools --exclude patches --exclude config.example.php --exclude .gitkeep --exclude books.json)
mkdir -p "$PREV" && rsync -a --delete --exclude config.php "$APP/" "$PREV/" || { say "backup failed"; exit 1; }
rsync -a "${EX[@]}" ./ "$APP/"
[ -f tools/after_deploy.php ] && php tools/after_deploy.php "$APP" >> "$LOG" 2>&1
echo "$L" > "$APP/version.txt"; echo "$L" > "$HOME/.sara-live-version"
sleep 2
# a slow moment on the shared server is not a bad release: ask up to 4 times before undoing
code() { local c n; for n in 1 2 3 4; do c=$(curl -s -m 20 -o /dev/null -w '%{http_code}' "$1"); [ "$c" = "$2" ] && break; sleep 8; done; echo "$c"; }
A=$(code "$URL/index.php" 200); B=$(code "$URL/api.php?action=catalog" 401); C=$(code "$URL/colour/" 200)
if [ "$A$B$C" = "200401200" ]; then say "live $L ok"
else rsync -a "$PREV/" "$APP/"; rm -f "$HOME/sara-pages-original/.applied"; echo "rolled back $L ($A $B $C)" > "$APP/version.txt"; say "live $L FAILED ($A $B $C), previous version restored"; fi
