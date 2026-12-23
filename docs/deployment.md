# Deployment guide

How homelab-mon is deployed behind a Cloudflare Tunnel, served at `https://homelabmon.himc29.dev`.

## Overview

```
Browser -> Cloudflare (HTTPS) -> cloudflared tunnel -> Uvicorn (127.0.0.1:8001) -> FastAPI -> psutil
```

- **Host:** Linux machine with systemd; Python 3.14 managed by uv
- **Storage:** none — no database, files, or persistent data
- **App server:** Uvicorn, single process, bound to localhost only
- **Public access:** Cloudflare Tunnel (no port forwarding, home IP stays hidden)
- **Routes:** `/api/info` (static data, fetched once) and `/api/stats` (live data, polled every few seconds); `/` is reserved for the web frontend and returns 404 until it is built
- **Exposure:** public — no authentication yet; `/api/*` is limited to 60 requests/min per client IP (in-memory, resets on restart)
- **Caching:** `/api/info` and `/api/stats` responses are cached in memory for 1 second

## 1. Prerequisites

- A domain on Cloudflare (here: `himc29.dev`, using the subdomain `homelabmon.himc29.dev`)
- SSH access to the host
- A user account to run the service (here: `himc29`)

## 2. App setup

Install `uv` (the Python package manager used by this project):

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

Open a new shell so `uv` is on your `PATH`. Clone the repo and install dependencies:

```bash
cd ~
git clone https://github.com/HimC29/homelab-mon
cd homelab-mon/backend
uv sync --frozen --no-dev
```

`uv sync` creates `backend/.venv/`. If Python 3.14 is not installed, uv downloads it automatically. Because the project pins the Tsinghua PyPI mirror in `pyproject.toml`, installs come from that index.

Test the app manually before setting up the service:

```bash
uv run uvicorn main:app --host 127.0.0.1 --port 8001
```

In another terminal:

```bash
curl -s http://127.0.0.1:8001/api/info
curl -s http://127.0.0.1:8001/api/stats
```

Stop the test server with `Ctrl+C`.

There is no `.env` or configuration file to create yet: no database, no secrets, and CORS is `GET`-only. `/` returns 404 until the frontend exists.

Rate limiting is configured in `backend/rate_limit.py` (`DEFAULT_LIMIT = 60` requests per `DEFAULT_WINDOW = 60` seconds per client IP, applied to `/api/*`). The state is in memory, so limits reset whenever the service restarts.

Response caching is configured in `backend/main.py` (`cache = TTLCache(ttl=1)`). Both `/api/info` and `/api/stats` reuse the previous response for 1 second, so concurrent clients share one collection pass. This state is also in memory.

## 3. systemd service for the app

`/etc/systemd/system/homelab-mon.service`:

```ini
[Unit]
Description=homelab-mon FastAPI app
After=network.target

[Service]
User=himc29
WorkingDirectory=/home/himc29/homelab-mon/backend
ExecStart=/home/himc29/homelab-mon/backend/.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8001 --proxy-headers --forwarded-allow-ips=127.0.0.1
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

- Calling `.venv/bin/uvicorn` directly avoids invoking uv at startup.
- `--proxy-headers --forwarded-allow-ips=127.0.0.1` makes Uvicorn trust `X-Forwarded-*` headers from cloudflared, which runs on localhost.

Enable and start:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now homelab-mon
systemctl status homelab-mon --no-pager
curl -s http://127.0.0.1:8001/api/info
```

## 4. Cloudflare Tunnel

Install `cloudflared`:

```bash
cd ~
wget https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
sudo dpkg -i cloudflared-linux-amd64.deb
```

Authenticate, create the tunnel, and add the DNS record:

```bash
cloudflared tunnel login
cloudflared tunnel create homelab-mon
cloudflared tunnel route dns homelab-mon homelabmon.himc29.dev
```

`tunnel login` prints a URL. Open it in a browser, pick the domain, and authorize.

Copy the credentials and write the config:

```bash
sudo mkdir -p /etc/cloudflared
sudo cp ~/.cloudflared/<TUNNEL_ID>.json /etc/cloudflared/
sudo nano /etc/cloudflared/config.yml
```

`/etc/cloudflared/config.yml`:

```yaml
tunnel: <TUNNEL_ID>
credentials-file: /etc/cloudflared/<TUNNEL_ID>.json
ingress:
  - hostname: homelabmon.himc29.dev
    service: http://127.0.0.1:8001
  - service: http_status:404
```

Install as a service:

```bash
sudo cloudflared service install
sudo systemctl enable --now cloudflared
systemctl status cloudflared --no-pager
```

The hostname is public: anyone can reach `/api/info` and `/api/stats` (they expose system details, and each uncached `/api/stats` computation samples the CPU for ~100 ms). The app enforces a per-IP limit of 60 requests/min on `/api/*` and caches responses for 1 second; Cloudflare Access / WAF rules are still possible follow-ups.

## 5. Updating

Backend change:

```bash
cd ~/homelab-mon
git pull
cd backend
uv sync --frozen --no-dev
sudo systemctl restart homelab-mon
```

There is no frontend build yet. When the web frontend is added under `/`, it will get its own build/update steps here; until then `/` returns 404 while `/api/*` works.

## 6. Troubleshooting

```bash
journalctl -u homelab-mon -n 30 --no-pager    # app logs
journalctl -u cloudflared -n 30 --no-pager    # tunnel logs
systemctl status homelab-mon --no-pager
systemctl status cloudflared --no-pager
curl -s http://127.0.0.1:8001/api/info        # test the app locally, bypassing the tunnel
curl -s http://127.0.0.1:8001/api/stats
```

| Symptom                                   | Likely cause                                                                 |
| ----------------------------------------- | ---------------------------------------------------------------------------- |
| Site unreachable, local `curl` works      | Tunnel down or wrong `service:` URL in `config.yml`                          |
| Tunnel returns 502                        | App not running or not listening on `127.0.0.1:8001`                         |
| Local `curl` fails                        | App not running, wrong port, or missing `.venv` (run `uv sync --frozen --no-dev`) |
| `404 Not Found` at `/`                    | Expected — frontend not built yet; test `/api/info` instead                  |
| `429 Too Many Requests` on `/api/*`       | Client IP exceeded 60 requests/min; wait `Retry-After` or raise the constants in `backend/rate_limit.py` |
| App won't start after reboot              | Check `journalctl -u homelab-mon` and `systemctl status homelab-mon`         |
| `/api/stats` feels slow or spikes CPU     | First call after the 1 s TTL samples CPU for ~100 ms; repeat calls are cached |
| Repeated `/api/stats` data within 1 s     | Expected — responses are cached for 1 second                                 |
| Temperature list is empty                 | Host has no readable sensors (expected on many machines/VMs)                 |

## 7. Never commit these

- `.env` or any secrets (if added later)
- `~/.cloudflared/*.json`, `/etc/cloudflared/*.json` and `cert.pem` (tunnel credentials)

## 8. Reboot test

After any major change, run `sudo reboot` and confirm that the app starts, the tunnel reconnects, and `https://homelabmon.himc29.dev/api/info` loads without manual steps.
