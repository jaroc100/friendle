#!/usr/bin/env bash
# Einmalig für den Server, vom Mac aus im Projektordner:
#   ssh root@SERVER_IP 'bash -s' < deploy/server-setup.sh
# oder mit einem normalen Benutzer, der sudo darf:
#   ssh BENUTZER@SERVER_IP 'sudo bash -s' < deploy/server-setup.sh
# Fragt sudo nach einem Passwort, stattdessen:
#   scp deploy/server-setup.sh BENUTZER@SERVER_IP:~ && ssh -t BENUTZER@SERVER_IP 'sudo bash ~/server-setup.sh'
# Installiert Docker, richtet die Firewall ein und legt /opt/friendle an.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
	echo "Bitte als root ausführen. Vom Mac aus:" >&2
	echo "  ssh root@SERVER_IP 'bash -s' < deploy/server-setup.sh" >&2
	echo "  oder: ssh BENUTZER@SERVER_IP 'sudo bash -s' < deploy/server-setup.sh" >&2
	exit 1
fi

# Welcher Benutzer sich per SSH anmeldet: bei sudo der aufrufende Benutzer, sonst root.
if [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != root ]; then
	KEYS="$(getent passwd "$SUDO_USER" | cut -d: -f6)/.ssh/authorized_keys"
else
	KEYS=/root/.ssh/authorized_keys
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
if [ -s "$KEYS" ]; then
	# Mit eigenem sudo-Benutzer wird root-Login ganz verboten, sonst nur per Key erlaubt.
	if [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != root ]; then
		ROOT_LOGIN=no
	else
		ROOT_LOGIN=prohibit-password
	fi
	cat > /etc/ssh/sshd_config.d/10-friendle-hardening.conf <<SSHD
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin $ROOT_LOGIN
MaxAuthTries 3
X11Forwarding no
SSHD
	sshd -t && systemctl reload ssh 2>/dev/null || systemctl reload sshd
	echo "SSH: Passwort-Login deaktiviert, nur noch Login per Key."
else
	echo "WARNUNG: Kein SSH-Key in $KEYS. Passwort-Login bleibt an. Lege einen Key an und führe das Skript erneut aus."
fi

# Automatische Sicherheitsupdates.
dpkg-reconfigure -f noninteractive unattended-upgrades

mkdir -p /opt/friendle /opt/caddy-sites
docker network inspect web >/dev/null 2>&1 || docker network create web
# Mit sudo gestartet: dieser Benutzer darf danach ohne root deployen.
if [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != root ]; then
	chown "$SUDO_USER": /opt/friendle /opt/caddy-sites
	usermod -aG docker "$SUDO_USER"
fi
echo
echo "Fertig. Docker $(docker --version | cut -d' ' -f3 | tr -d ',') ist installiert, /opt/friendle ist bereit."
echo "Als Nächstes auf deinem Mac: ./deploy/deploy.sh ${SUDO_USER:-root}@SERVER_IP deine-domain.duckdns.org"
