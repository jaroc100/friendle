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
apt-get install -y ca-certificates curl rsync ufw unattended-upgrades fail2ban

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

# fail2ban sperrt IPs nach wiederholten fehlgeschlagenen SSH-Logins.
cat > /etc/fail2ban/jail.d/sshd.local <<'JAIL'
[sshd]
enabled = true
backend = systemd
maxretry = 5
bantime = 1h
JAIL
systemctl enable --now fail2ban
systemctl restart fail2ban

# SSH: Passwort-Login nur abschalten, wenn ein SSH-Key hinterlegt ist (sonst sperrst du dich aus).
if [ -s /root/.ssh/authorized_keys ]; then
	cat > /etc/ssh/sshd_config.d/10-friendle-hardening.conf <<'SSHD'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
MaxAuthTries 3
X11Forwarding no
SSHD
	sshd -t && systemctl reload ssh 2>/dev/null || systemctl reload sshd
	echo "SSH: Passwort-Login deaktiviert, nur noch Login per Key."
else
	echo "WARNUNG: Kein SSH-Key in /root/.ssh/authorized_keys. Passwort-Login bleibt an. Lege einen Key an und führe das Skript erneut aus."
fi

# Automatische Sicherheitsupdates.
dpkg-reconfigure -f noninteractive unattended-upgrades

mkdir -p /opt/friendle
echo
echo "Fertig. Docker $(docker --version | cut -d' ' -f3 | tr -d ',') ist installiert, /opt/friendle ist bereit."
echo "Als Nächstes auf deinem Mac: ./deploy/deploy.sh root@SERVER_IP deine-domain.duckdns.org"
