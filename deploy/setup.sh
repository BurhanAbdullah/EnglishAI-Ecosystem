#!/usr/bin/env bash
# Sets up Modern English on a fresh Ubuntu server.
# Usage: sudo bash deploy/setup.sh your-name.duckdns.org you@example.org
set -euo pipefail
DOMAIN="${1:?Give the web address, e.g. modern-english.duckdns.org}"
ADMIN="${2:?Give your email address (it becomes the administrator)}"
cd "$(dirname "$0")"

command -v docker >/dev/null || curl -fsSL https://get.docker.com | sh

# Oracle's Ubuntu images block web traffic by default.
for port in 80 443; do
  iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null || iptables -I INPUT -p tcp --dport "$port" -j ACCEPT
done
command -v netfilter-persistent >/dev/null && netfilter-persistent save

# Secrets are created once and never overwritten.
if [ ! -f .env ]; then
  umask 077
  cat > .env <<ENV
DOMAIN=$DOMAIN
ADMIN_BOOTSTRAP_EMAIL=$ADMIN
DB_PASSWORD=$(openssl rand -hex 24)
DATA_ENCRYPTION_KEY=$(openssl rand -hex 32)
ENV
fi

docker compose -f compose.yml --env-file .env up -d --build

# Daily database backup at 03:00, kept for 7 days.
mkdir -p backups && chmod 700 backups
DIR="$(pwd)"
cat > /etc/cron.d/modern-english-backup <<CRON
0 3 * * * root cd $DIR && docker compose -f compose.yml --env-file .env exec -T db pg_dump -U postgres -Fc modern_english > backups/db-\$(date +\%u).dump
CRON

echo
echo "Started. Open https://$DOMAIN in a minute or two."
echo "IMPORTANT: copy $DIR/.env to a safe place. Without DATA_ENCRYPTION_KEY, saved progress cannot be read."
