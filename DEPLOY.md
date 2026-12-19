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

## 2. Hetzner Cloud Firewall prüfen (nur falls vorhanden)

Hetzner bietet eine eigene Firewall in der Weboberfläche an, die vor dem Server sitzt. Die ist optional.

1. Öffne die [Hetzner Cloud Console](https://console.hetzner.cloud) und klicke auf deinen Server.
2. Öffne den Tab **Firewalls**.
   - Steht dort **keine** Firewall: nichts zu tun, weiter mit Schritt 3.
   - Ist eine Firewall zugewiesen: klicke sie an und prüfe die **eingehenden Regeln (Inbound)**.
     Dort müssen TCP 22 (SSH), TCP 80, TCP 443 und UDP 443 erlaubt sein. Fehlt etwas, mit **Regel hinzufügen** ergänzen.

Ohne Port 80 bekommt Caddy kein HTTPS-Zertifikat. Die zweite Firewall direkt auf dem Server (ufw) richtet Schritt 3 ein.

## 3. Server einmalig einrichten

Diesen Befehl führst du **auf deinem Mac** im Terminal aus, im Projektordner `friendle`
(nicht auf dem Server). Er schickt das Skript per SSH an den Server und führt es dort als root aus.

Wenn du dich als `root` einloggst (Standard bei Hetzner Cloud):

```sh
ssh root@SERVER_IP 'bash -s' < deploy/server-setup.sh
```

Wenn du dich mit einem eigenen Benutzer einloggst, der `sudo` darf (empfohlen, root-Login bleibt dann aus):

```sh
scp deploy/server-setup.sh BENUTZER@SERVER_IP:~
ssh -t BENUTZER@SERVER_IP 'sudo bash ~/server-setup.sh'
```

So kann `sudo` nach deinem Passwort fragen. Das Skript lässt den root-Login in diesem Fall ganz abgeschaltet.

Kommt die Meldung „Bitte als root ausführen“, lief das Skript ohne root-Rechte, zum Beispiel direkt auf
dem Mac mit `bash deploy/server-setup.sh` oder mit einem Benutzer ohne `sudo`. Nimm dann einen der beiden
Befehle oben. Fragt `sudo` nach einem Passwort und bricht ab, logge dich einmal per `ssh` ein, führe
`sudo true` aus und starte den Befehl danach erneut.

Das Skript installiert Docker, schaltet die Firewall (ufw) mit SSH, 80 und 443 ein, installiert fail2ban,
aktiviert automatische Sicherheitsupdates und legt `/opt/friendle` an. Wenn für deinen Login ein SSH-Key
hinterlegt ist, wird der Passwort-Login abgeschaltet. Ohne Key bleibt er an, damit du dich nicht aussperrst.

## 4. Friendle deployen

```sh
./deploy/deploy.sh root@SERVER_IP friendle.duckdns.org
```

Mit eigenem Benutzer statt `root`: `./deploy/deploy.sh BENUTZER@SERVER_IP friendle.duckdns.org`.

Das Skript kopiert das Projekt per rsync auf den Server, speichert die Domain in `/opt/friendle/.env`,
baut das Docker-Image und startet App und Caddy. Danach läuft das Spiel unter
`https://friendle.duckdns.org`. Das erste Zertifikat kann eine Minute dauern.

## Updates

Nach Änderungen im Code einfach (ohne Domain):

```sh
./deploy/deploy.sh root@SERVER_IP
```

Laufende Spiele enden dabei, weil Räume nur im Speicher liegen.

## Automatisch deployen bei jedem Push auf `main`

Der Workflow `.github/workflows/deploy.yml` prüft jeden Push auf `main` (Abhängigkeiten, Typen, Build)
und deployt danach automatisch auf den Server. Schlägt eine Prüfung fehl, wird nichts deployt.
Alle Server-Daten liegen als Secrets in GitHub, nicht im Repo. Einmalig einrichten:

### 1. Eigenen SSH-Key nur für GitHub anlegen (auf dem Mac)

```sh
ssh-keygen -t ed25519 -f ~/.ssh/friendle_deploy -N "" -C "github-actions-friendle"
ssh-copy-id -i ~/.ssh/friendle_deploy.pub BENUTZER@SERVER_IP
```

Nimm nicht deinen persönlichen Key: Diesen hier kannst du jederzeit auf dem Server wieder entfernen
(Zeile mit `github-actions-friendle` in `~/.ssh/authorized_keys` löschen), ohne dich selbst auszusperren.

Den Fingerabdruck des Servers für GitHub holen. Prüfe, dass `ssh BENUTZER@SERVER_IP` ohne Warnung
funktioniert, dann:

```sh
ssh-keyscan -p 22 SERVER_IP 2>/dev/null
```

### 2. Environment `production` in GitHub anlegen

Im Repo auf GitHub: **Settings → Environments → New environment**, Name `production`.
Unter **Deployment branches and tags** am besten **Selected branches** wählen und `main` eintragen,
damit nur `main` an die Secrets kommt.

**Environment secrets** (Add environment secret):

| Name              | Inhalt                                                        |
| ----------------- | ------------------------------------------------------------- |
| `SSH_HOST`        | IP-Adresse des Servers                                        |
| `SSH_USER`        | dein Benutzer auf dem Server                                  |
| `SSH_PRIVATE_KEY` | kompletter Inhalt von `~/.ssh/friendle_deploy` (privater Key) |
| `SSH_KNOWN_HOSTS` | Ausgabe von `ssh-keyscan` aus Schritt 1                       |

**Environment variables** (Add environment variable):

| Name       | Inhalt                                      |
| ---------- | ------------------------------------------- |
| `DOMAIN`   | `friendle.duckdns.org`                      |
| `SSH_PORT` | nur nötig, wenn SSH nicht auf Port 22 läuft |

Den privaten Key kopierst du auf dem Mac mit `pbcopy < ~/.ssh/friendle_deploy` in die Zwischenablage.

Alternativ mit der GitHub CLI (`gh`), im Projektordner:

```sh
gh api -X PUT repos/jaroc100/friendle/environments/production
gh secret set SSH_HOST --env production --body "SERVER_IP"
gh secret set SSH_USER --env production --body "BENUTZER"
gh secret set SSH_PRIVATE_KEY --env production < ~/.ssh/friendle_deploy
ssh-keyscan -p 22 SERVER_IP 2>/dev/null | gh secret set SSH_KNOWN_HOSTS --env production
gh variable set DOMAIN --env production --body "friendle.duckdns.org"
```

### 3. Pushen

Ab jetzt startet jeder Push auf `main` den Workflow. Du siehst ihn im Repo unter **Actions**.
Über **Run workflow** kannst du ein Deployment auch von Hand starten.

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
