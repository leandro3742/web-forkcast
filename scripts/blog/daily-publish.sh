#!/bin/bash
# ForkCast Blog - Daily publish
# Generates 1 article (Claude Code) + pushes to GitHub main (Vercel auto-deploys)
# Managed by launchd: ~/Library/LaunchAgents/com.forkcast.blog.plist (único scheduler; no usar crontab)
#
# Trabaja SIEMPRE sobre una copia aparte del repo landing (git worktree en HEAD
# detached, sincronizada con origin/main). Nunca toca el checkout de
# /Users/leandro/forkcast/landing, así que no importa en qué rama esté.
# Antes (hasta 2026-10-05) commiteaba en la rama abierta y pusheaba main local:
# los artículos quedaban en ramas de trabajo y no se publicaban.

set -euo pipefail

export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:$PATH"

ROOT=/Users/leandro/forkcast
REPO="$ROOT/landing"
BLOG_WT="$ROOT/.worktrees/landing-blog"
LOG="$REPO/blog/cron.log"
LOCK="/tmp/forkcast-blog-publish.lock"
GIT=/usr/bin/git

# Evita dos corridas simultáneas
if ! mkdir "$LOCK" 2>/dev/null; then
  echo "[$(date)] Skipping: otra corrida en curso ($LOCK)."
  exit 0
fi
trap 'rmdir "$LOCK"' EXIT

# Worktree dedicado al blog (se crea la primera vez)
if [ ! -d "$BLOG_WT" ]; then
  $GIT -C "$REPO" fetch -q origin main
  $GIT -C "$REPO" worktree add --detach "$BLOG_WT" origin/main
fi

cd "$BLOG_WT"
$GIT fetch -q origin main
$GIT checkout -q --detach origin/main
$GIT reset -q --hard origin/main
$GIT clean -q -fd blog/

# Desde 24/12/2026: 3 notas por semana (lunes, miércoles y viernes). El plist sigue
# corriendo todos los días; los demás días sale acá sin hacer nada.
case "$(date +%u)" in
  1|3|5) ;;
  *) echo "[$(date)] Skipping: solo se publica lunes, miércoles y viernes."; exit 0 ;;
esac

# Guard: una nota por día calendario. Hasta 10/12/2026 era "20 horas desde la última":
# si una nota salía tarde (ej. 20:10 por timeout o Mac sin uso) el día siguiente se salteaba.
LAST_DAY=$($GIT log origin/main --format="%cd" --date=format-local:%Y-%m-%d --grep="blog: add article" -1 2>/dev/null || true)
if [ "$LAST_DAY" = "$(date +%Y-%m-%d)" ]; then
  echo "[$(date)] Skipping: ya hay nota publicada hoy."
  exit 0
fi

# A las 7:00 la Mac suele estar en "DarkWake" (se despierta 1 minuto y se vuelve a dormir) y
# Claude se corta por timeout (23-27/11). Se espera a que alguien use la Mac (teclado/mouse en
# los últimos 10 min) y recién ahí se genera; caffeinate la mantiene despierta mientras tanto.
idle_secs() { /usr/sbin/ioreg -c IOHIDSystem | /usr/bin/awk '/HIDIdleTime/ {print int($NF/1000000000); exit}'; }
WAITED=0
while [ "$(idle_secs)" -gt 600 ]; do
  if [ "$(date +%H)" -ge 22 ]; then
    echo "[$(date)] Nadie usó la Mac hoy: no se genera nota."
    exit 0
  fi
  [ "$WAITED" -eq 0 ] && echo "[$(date)] Mac sin uso: espero a que se use para generar."
  WAITED=1
  sleep 120
done

echo "[$(date)] Starting daily blog publish..."

# Desde 21/11/2026 la nota la escribe Claude Code (suscripción, Opus) en vez de la API de OpenAI.
# El generador viejo (generate.mjs, OpenAI) queda como respaldo manual.
# caffeinate: el 23/11 la Mac volvió a dormirse a mitad de la nota y Claude cortó por timeout
LANDING_DIR="$BLOG_WT" /usr/bin/caffeinate -is /opt/homebrew/bin/node "$ROOT/scripts/blog/generate-claude.mjs" >> "$LOG" 2>&1

# Desde 4/12/2026: rehace "Más artículos" de todas las notas para que la nueva reciba enlaces
# y ninguna quede sin enlaces entrantes (Google no indexaba las huérfanas). Si falla, se publica igual.
LANDING_DIR="$BLOG_WT" /opt/homebrew/bin/node "$ROOT/scripts/blog/relink.mjs" >> "$LOG" 2>&1 || echo "[$(date)] relink falló, se publica sin rehacer enlaces." >> "$LOG"

$GIT add blog/ sitemap.xml
# Solo publicar si hay una nota nueva (el 31/10 se commiteó solo el sitemap)
if [ -z "$($GIT diff --cached --name-only --diff-filter=A -- 'blog/*.html')" ]; then
  echo "[$(date)] Sin nota nueva, no se publica."
  exit 0
fi
$GIT commit -q -m "blog: add article [$(date +%Y-%m-%d)]"

# Push a main; si main avanzó mientras tanto, rebase y reintento
if ! $GIT push -q origin HEAD:main >> "$LOG" 2>&1; then
  echo "  Push rechazado, rebase sobre origin/main y reintento..."
  $GIT fetch -q origin main
  $GIT rebase -q origin/main
  $GIT push -q origin HEAD:main >> "$LOG" 2>&1
fi

echo "[$(date)] Done! Publicado en main: $($GIT log -1 --format='%h %s')"

# Avisar a Bing/IndexNow (ChatGPT busca sobre el índice de Bing). La clave es pública: está en la web.
INDEXNOW_KEY="dbfe254d84df4a5a0f968d19c2ad274e"
NEW_URLS=$($GIT diff --name-only --diff-filter=A HEAD~1 HEAD -- 'blog/*.html' | sed 's#^#https://www.forkcast.tech/#' | /usr/bin/python3 -c 'import sys,json;print(json.dumps([l.strip() for l in sys.stdin if l.strip()]+["https://www.forkcast.tech/blog/","https://www.forkcast.tech/sitemap.xml"]))')
sleep 90  # que Vercel termine de desplegar
/usr/bin/curl -s -o /dev/null -w "[$(date)] IndexNow: HTTP %{http_code}\n" -X POST https://api.indexnow.org/indexnow \
  -H 'Content-Type: application/json; charset=utf-8' \
  -d "{\"host\":\"www.forkcast.tech\",\"key\":\"$INDEXNOW_KEY\",\"keyLocation\":\"https://www.forkcast.tech/$INDEXNOW_KEY.txt\",\"urlList\":$NEW_URLS}" || true
