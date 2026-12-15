#!/usr/bin/env bash
set -euo pipefail

export NVM_DIR="$HOME/.nvm"
if [ -s "$NVM_DIR/nvm.sh" ]; then
  . "$NVM_DIR/nvm.sh"
fi

APP_DIR="${1:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
cd "$APP_DIR"

echo "==> Deploy Dolj24 in $APP_DIR"
PREV_LOCK_HASH="$(sha256sum package-lock.json 2>/dev/null | awk '{print $1}' || true)"

git pull origin main

NEW_LOCK_HASH="$(sha256sum package-lock.json 2>/dev/null | awk '{print $1}' || true)"
if [ "$PREV_LOCK_HASH" != "$NEW_LOCK_HASH" ]; then
  echo "==> package-lock.json changed; running npm install..."
  npm install
else
  echo "==> Dependencies unchanged; skipping npm install."
fi

echo "==> Stopping PM2 to free RAM for Next.js production build..."
pm2 stop dolj24 2>/dev/null || pm2 stop all 2>/dev/null || true

echo "==> Running Next.js build..."
NODE_OPTIONS="--max-old-space-size=1536" npm run build

echo "==> Starting PM2..."
pm2 start dolj24 2>/dev/null || pm2 restart all 2>/dev/null || systemctl restart dolj24

echo "==> Purging Nginx proxy cache and reloading Nginx..."
for cache_dir in /var/cache/nginx /tmp/nginx-cache $(grep -RhoE 'proxy_cache_path\s+[^ ]+' /etc/nginx 2>/dev/null | awk '{print $2}' | sort -u); do
  if [ -d "$cache_dir" ]; then
    rm -rf "${cache_dir:?}"/*
    echo "    Cleared cache: $cache_dir"
  fi
done
nginx -t 2>/dev/null && (nginx -s reload 2>/dev/null || systemctl reload nginx 2>/dev/null || true)

sleep 2
echo "==> Smoke checks:"
for path in "/" "/robots.txt" "/pagina/politica-de-corecturi" "/media/facebook-popup-banner.webp"; do
  code="$(curl -s -o /dev/null -w '%{http_code}' "https://dolj24.com${path}")"
  echo "    https://dolj24.com${path} -> HTTP ${code}"
done
echo "==> Done!"
