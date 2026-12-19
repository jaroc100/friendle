#!/usr/bin/env bash
# Vom Mac aus ausführen, im Projektordner:
#   ./deploy/deploy.sh root@SERVER_IP [DOMAIN]
# Kopiert das Projekt nach /opt/friendle, baut das Docker-Image und startet App + Caddy.
# DOMAIN nur beim ersten Mal (oder zum Ändern) angeben, sie wird in /opt/friendle/.env gespeichert.
# Die GitHub-Action (.github/workflows/deploy.yml) ruft dieses Skript bei jedem Push auf main auf.
set -euo pipefail

TARGET="${1:-}"
DOMAIN="${2:-}"
REMOTE_DIR=/opt/friendle

if [ -z "$TARGET" ]; then
	echo "Benutzung: ./deploy/deploy.sh root@SERVER_IP [DOMAIN]" >&2
	exit 1
fi

if [ -n "$DOMAIN" ] && ! printf '%s' "$DOMAIN" | grep -Eq '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'; then
	echo "Ungültige Domain: $DOMAIN" >&2
	exit 1
fi

cd "$(dirname "$0")/.."

echo "→ Kopiere Projekt nach $TARGET:$REMOTE_DIR"
rsync -az --delete \
	--exclude node_modules --exclude .svelte-kit --exclude build \
	--exclude .git --exclude .github --exclude .env --exclude .idea --exclude .vscode --exclude .DS_Store \
	./ "$TARGET:$REMOTE_DIR/"

if [ -n "$DOMAIN" ]; then
	echo "→ Setze DOMAIN=$DOMAIN"
	ssh "$TARGET" "echo 'DOMAIN=$DOMAIN' > $REMOTE_DIR/.env"
fi

ssh "$TARGET" "test -s $REMOTE_DIR/.env" || {
	echo "Keine Domain gesetzt. Beim ersten Mal: ./deploy/deploy.sh $TARGET deine-domain.duckdns.org" >&2
	exit 1
}

echo "→ Baue und starte Container"
# Gemeinsames Netz und Ordner für weitere Seiten hinter demselben Caddy (z. B. weihnachten).
ssh "$TARGET" "docker network inspect web >/dev/null 2>&1 || docker network create web"
ssh "$TARGET" "test -d /opt/caddy-sites" || {
	echo "/opt/caddy-sites fehlt. Einmalig: ssh -t $TARGET 'sudo mkdir -p /opt/caddy-sites && sudo chown \$USER: /opt/caddy-sites'" >&2
	exit 1
}
ssh "$TARGET" "cd $REMOTE_DIR && docker compose up -d --build --remove-orphans && docker image prune -f >/dev/null"

DOMAIN_SET=$(ssh "$TARGET" "grep '^DOMAIN=' $REMOTE_DIR/.env | cut -d= -f2")
echo
echo "Fertig: https://$DOMAIN_SET"
echo "Logs ansehen: ssh $TARGET 'cd $REMOTE_DIR && docker compose logs -f'"
