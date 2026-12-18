# Friendle auf den Hetzner-Server bringen

Dauer: etwa 15 Minuten. Du brauchst: deinen Hetzner-Server (Ubuntu oder Debian), SSH-Zugang als root und einen Mac mit diesem Projekt.

## 1. Gratis-Domain bei DuckDNS holen

1. Gehe auf <https://www.duckdns.org> und melde dich an (z. B. mit GitHub).
2. Trage einen Namen ein, z. B. `friendle`, und klicke **add domain**. Du bekommst `friendle.duckdns.org`
   (falls vergeben, einen anderen Namen wählen).
3. Trage bei **current ip** die öffentliche IPv4-Adresse deines Servers ein (steht in der Hetzner Cloud Console)
   und klicke **update ip**.
4. Prüfen (auf dem Mac): `dig +short friendle.duckdns.org` muss die Server-IP zeigen. Das kann ein paar Minuten dauern.

Die Hetzner-IP ändert sich nicht, du musst bei DuckDNS also nichts automatisch aktualisieren.
HTTPS holt Caddy später selbst bei Let's Encrypt.

## 2. Hetzner Cloud Firewall prüfen

Falls du in der Hetzner Console eine **Firewall** am Server hast, erlaube dort eingehend:
TCP 22, TCP 80, TCP 443 und UDP 443. Ohne Port 80 bekommt Caddy kein Zertifikat.

## 3. Server einmalig einrichten

Im Projektordner auf dem Mac:

```sh
ssh root@SERVER_IP 'bash -s' < deploy/server-setup.sh
```

Das installiert Docker, schaltet die Firewall (ufw) mit SSH, 80 und 443 ein, installiert fail2ban,
aktiviert automatische Sicherheitsupdates und legt `/opt/friendle` an. Wenn auf dem Server ein SSH-Key
hinterlegt ist, wird der Passwort-Login abgeschaltet. Ohne Key bleibt er an, damit du dich nicht aussperrst.

## 4. Friendle deployen

```sh
./deploy/deploy.sh root@SERVER_IP friendle.duckdns.org
```

Das Skript kopiert das Projekt per rsync auf den Server, speichert die Domain in `/opt/friendle/.env`,
baut das Docker-Image und startet App und Caddy. Danach läuft das Spiel unter
`https://friendle.duckdns.org`. Das erste Zertifikat kann eine Minute dauern.

## Updates

Nach Änderungen im Code einfach (ohne Domain):

```sh
./deploy/deploy.sh root@SERVER_IP
```

Laufende Spiele enden dabei, weil Räume nur im Speicher liegen.

## Nützliche Befehle auf dem Server

```sh
cd /opt/friendle
docker compose ps            # läuft alles?
docker compose logs -f app   # Logs der App
docker compose logs -f caddy # Logs von Caddy (z. B. Zertifikat)
docker compose logs app | grep '"type":"security"'  # verdächtige Aktivität
docker compose restart       # neu starten
docker compose down          # stoppen
```

## Fehlersuche

- **Seite lädt nicht / Zertifikatsfehler:** `dig +short DEINE_DOMAIN` muss die Server-IP zeigen, und
  Port 80 und 443 müssen offen sein (ufw und Hetzner-Firewall). Dann `docker compose logs caddy` ansehen.
- **„Connecting…" bleibt stehen:** `docker compose logs app` prüfen. WebSockets leitet Caddy automatisch weiter.
- **Später eine eigene Domain:** A-Record auf die Server-IP setzen, dann
  `./deploy/deploy.sh root@SERVER_IP neue-domain.de`.
