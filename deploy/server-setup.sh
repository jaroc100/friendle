#!/usr/bin/env bash
# Einmalig auf dem Hetzner-Server ausführen (als root), z. B.:
#   ssh root@SERVER_IP 'bash -s' < deploy/server-setup.sh
# Installiert Docker, richtet die Firewall ein und legt /opt/friendle an.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
	echo "Bitte als root ausführen." >&2
	exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y ca-certificates curl rsync ufw unattended-upgrades

if ! command -v docker >/dev/null 2>&1; then
	curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker

# Firewall: nur SSH, HTTP und HTTPS (443/udp für HTTP/3).
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

# Automatische Sicherheitsupdates.
dpkg-reconfigure -f noninteractive unattended-upgrades

mkdir -p /opt/friendle
echo
echo "Fertig. Docker $(docker --version | cut -d' ' -f3 | tr -d ',') ist installiert, /opt/friendle ist bereit."
echo "Als Nächstes auf deinem Mac: ./deploy/deploy.sh root@SERVER_IP deine-domain.duckdns.org"
