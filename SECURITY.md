# Security

Friendle has no accounts, passwords, database, admin area or cookies. A player is a random
token in `localStorage`; rooms live in server memory. The protections below follow from that.

| Area                         | What is in place                                                                                                                                                                                                               | Where                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| HTTPS                        | Caddy gets certificates and redirects HTTP to HTTPS; HSTS for one year                                                                                                                                                         | `Caddyfile`                                              |
| Security headers             | CSP (script hashes/nonces from SvelteKit), `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy, COOP, CORP; `Server` header removed                                                                        | `vite.config.ts`, `Caddyfile`                            |
| XSS                          | Svelte escapes all output, no `{@html}`; CSP blocks injected scripts; names stripped of control and bidi characters                                                                                                            | `server/rooms.ts`                                        |
| CSRF / cross-site WebSockets | Socket.IO accepts only the site's own `Origin` (`ORIGIN`); no CORS headers; SvelteKit's origin check stays on                                                                                                                  | `server/security.ts`, `server/socket.ts`                 |
| Player impersonation         | Each player has a secret token (never sent to others) and a separate public id; host actions check the public id server-side                                                                                                   | `server/rooms.ts`                                        |
| Input validation             | Every event payload is type-checked: token format, name length, avatar from a fixed list, 4-letter codes, 5-letter words, integer rounds                                                                                       | `server/rooms.ts`                                        |
| Rate limiting                | 20 events per 2 s per connection (5 strikes disconnects), 10 new rooms per minute per IP, 15 wrong room codes per minute per IP, 20 connections per IP, 300 page requests per minute per IP, max 5,000 rooms, 4 KB max message | `server/rooms.ts`, `server/index.ts`, `server/socket.ts` |
| Answer secrecy               | The server picks and checks words; other players receive colors only; the answer is sent after the round ends                                                                                                                  | `server/rooms.ts`                                        |
| Logging                      | Suspicious activity is logged as JSON lines with `"type":"security"`                                                                                                                                                           | `server/security.ts`                                     |
| Containers                   | App not exposed to the internet, read-only filesystem, non-root user, all capabilities dropped, `no-new-privileges`, memory and process limits                                                                                 | `docker-compose.yml`, `Dockerfile`                       |
| Server                       | Firewall (22, 80, 443 only), fail2ban for SSH, key-only SSH login when a key exists, automatic security updates                                                                                                                | `deploy/server-setup.sh`                                 |
| Production mode              | `NODE_ENV=production`, no source maps, Socket.IO client file not served                                                                                                                                                        | `docker-compose.yml`, `server/socket.ts`                 |
| Secrets and files            | No secrets in the code or history (gitleaks); `.env`, `.git` and IDE folders are kept out of the image and the upload                                                                                                          | `.dockerignore`, `deploy/deploy.sh`                      |

Watch security events on the server:

```sh
cd /opt/friendle && docker compose logs -f app | grep '"type":"security"'
```

Check dependencies before each deploy with `bun audit`.
