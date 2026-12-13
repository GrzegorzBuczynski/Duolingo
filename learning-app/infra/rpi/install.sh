#!/bin/sh
# Instaluje MojeLingo jako usluge systemd (start z systemem) + codzienna kopie bazy.
# Uzycie (z katalogu repozytorium):  sudo learning-app/infra/rpi/install.sh [--https]
set -eu
DIR=$(cd "$(dirname "$0")/../../.." && pwd)
PROFILE=""
[ "${1:-}" = "--https" ] && PROFILE="--profile https"

command -v docker >/dev/null || { echo "Brak Dockera: curl -fsSL https://get.docker.com | sh"; exit 1; }
docker compose version >/dev/null || { echo "Brak 'docker compose' (plugin compose)"; exit 1; }
command -v make >/dev/null || { echo "Brak make: sudo apt install make"; exit 1; }
[ -f "$DIR/learning-app/infra/.env" ] || { echo "Brak learning-app/infra/.env (wzor: .env.example)"; exit 1; }
[ -d "$DIR/learning-app/media" ] || echo "UWAGA: brak learning-app/media - aplikacja ruszy bez nagran"

for unit in mojelingo.service mojelingo-backup.service mojelingo-backup.timer; do
  sed -e "s|@DIR@|$DIR|g" -e "s|@PROFILE@|$PROFILE|g" "$DIR/learning-app/infra/rpi/$unit" > "/etc/systemd/system/$unit"
done
systemctl enable docker
systemctl daemon-reload
echo "Budowanie obrazow (pierwszy raz na RPi kilka-kilkanascie minut)..."
cd "$DIR" && docker compose -f learning-app/infra/docker-compose.yml $PROFILE build
systemctl enable --now mojelingo.service mojelingo-backup.timer
systemctl --no-pager status mojelingo.service | head -5
echo "Gotowe. Aplikacja: http://$(hostname -I | awk '{print $1}')/  (status: systemctl status mojelingo)"
