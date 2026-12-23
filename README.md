# homelab-mon

![FastAPI](https://img.shields.io/badge/FastAPI-0.168-009688)
![Python](https://img.shields.io/badge/Python-3.14-blue)
![License](https://img.shields.io/badge/License-MIT-green)

**Live at [homelabmon.himc29.dev](https://homelabmon.himc29.dev)** — a small
FastAPI backend that reports host system information and live stats collected
with `psutil`, plus a React dashboard served at `/`.

## Using it

The backend exposes four read-only `GET` endpoints:

- `GET /api/health` — lightweight health check returning `{ "status": "ok" }`
- `GET /api/info` — static data, fetched once when the page loads
- `GET /api/stats` — live data, polled every 2 seconds by the dashboard
- `GET /api/history` — recent compact samples for charts, fetched once when the
  page loads

All return JSON and share a per-IP rate limit. The dashboard itself is served
at `/` from the built frontend.

## Features

- **System info** — `/api/info` returns `system` (hostname, OS, kernel, arch),
  `cpu` (model, physical cores, logical threads), and `capacity` (RAM/swap
  totals plus each disk's device, mountpoint, fstype, and total size).
- **Live stats** — `/api/stats` returns `timestamp`, `system` (uptime, load
  average), `cpu` (overall usage, per-core usage, frequency), `memory`
  (RAM/swap used and percent), `network` (bytes sent/received), `disks`
  (used/free/percent per mountpoint), and `temperature` (sensor chip, label,
  current °C). Broken or out-of-range sensor values are filtered out.
- **Rate limiting** — `/api/*` is limited to 60 requests per minute per client
  IP using an in-memory sliding window (`429` with `Retry-After` and
  `X-RateLimit-*` headers). Client IPs come from proxy headers, so it works
  correctly behind the Cloudflare Tunnel.
- **History** — a background sampler records a compact point every 2 seconds
  and keeps the last hour in memory (1,800 points). `/api/history` returns
  `{ "interval": 2, "samples": [...] }` with timestamp, CPU, RAM, swap,
  network bytes, load average, and max temperature per point.
- **Caching** — `/api/info`, `/api/stats`, and `/api/history` responses are
  cached for 1 second in memory, so concurrent clients share one collection
  pass instead of repeating disk scans and the CPU sample.
- **Dashboard** — a single-page React app at `/` with a sticky host sidebar,
  live CPU/memory/network readouts, storage usage bars, sensor readings, and
  hand-rolled SVG sparklines seeded from `/api/history` with hover and keyboard
  readouts. Polling pauses while the tab is hidden and resumes on return.
- **Read-only and stateless** — no accounts, no database, and no persistent
  files; history, rate-limit, and cache state reset whenever the service
  restarts.
- **Linux-aware collection** — reads the CPU model from `/proc/cpuinfo`,
  detects the distro via `platform.freedesktop_os_release()`, and tolerates
  hosts without readable temperature sensors.

## Tech stack

- **Backend:** FastAPI 0.168 + Uvicorn with `psutil`, managed by `uv`
  (`pyproject.toml` / `uv.lock`) and requiring Python 3.14+. CORS is open for
  `GET` requests only.
- **Frontend:** React 19 + Vite 8 + Tailwind CSS v4 in `web/` (plain JSX,
  Prettier with 4-space indent). Built assets in `web/dist` are served at `/`
  from the same origin as the API.
- **Data:** none — the app keeps only in-memory rate-limit buckets, a 1-second
  TTL response cache, and the last hour of stats history.

| File / Folder            | What's in it                                              |
| ------------------------ | --------------------------------------------------------- |
| `backend/main.py`        | FastAPI app, endpoints, lifespan sampler, middleware      |
| `backend/collector.py`   | `psutil` / `platform` helpers for info and live stats     |
| `backend/history.py`     | Background-sample ring buffer (last hour) and compact     |
| `backend/rate_limit.py`  | Per-IP sliding-window rate limiter for `/api/*`           |
| `backend/ttl_cache.py`   | In-memory TTL cache used by the endpoints                 |
| `backend/pyproject.toml` | uv project settings, dependencies, and dev tools (`ruff`) |
| `web/`                   | React dashboard (Vite + Tailwind CSS v4)                  |
| `docs/`                  | `deployment.md` guide                                     |

## Run locally

Requires Python 3.14+ and `uv` (uv will download Python 3.14 automatically if
it is missing).

```bash
git clone https://github.com/HimC29/homelab-mon
cd homelab-mon/backend
uv sync
uv run uvicorn main:app --host 127.0.0.1 --port 8001
```

`uv sync` creates `backend/.venv/`. In another terminal:

```bash
curl -s http://127.0.0.1:8001/api/info
curl -s http://127.0.0.1:8001/api/stats
curl -s http://127.0.0.1:8001/api/history
```

Lint with `uv run ruff check` (and `uv run ruff format --check`) from
`backend/`.

To work on the dashboard with hot reload, keep the backend running on port
`8001` and start Vite in another terminal (it proxies `/api` to the backend):

```bash
cd web
npm install
npm run dev
```

`/` returns `404` in production only when `web/dist` has not been built yet.

## Building for production

Build the frontend first; FastAPI mounts `web/dist` at `/` on startup if it
exists, so build before starting (or restart) Uvicorn:

```bash
cd web
npm install
npm run build
```

Then run Uvicorn with the production dependencies from the uv-managed `.venv`:

```bash
cd backend
uv sync --frozen --no-dev
.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8001 \
  --proxy-headers --forwarded-allow-ips=127.0.0.1
```

Bind to `127.0.0.1` only when a reverse proxy or Cloudflare Tunnel sits in
front — the tunnel config forwards `homelabmon.himc29.dev` to
`http://127.0.0.1:8001`. The proxy flags make Uvicorn trust
`X-Forwarded-For` from localhost so the rate limiter sees real visitor IPs.
There is no `.env` to configure: limit/cache settings live at the top of
`backend/rate_limit.py` (`DEFAULT_LIMIT`, `DEFAULT_WINDOW`) and
`backend/main.py` (`TTLCache(ttl=1)`). See `docs/deployment.md` for the full
systemd and tunnel setup.

## Changelog

### Unreleased

- Added `GET /api/health` returning `{ "status": "ok" }` for uptime checks

### v1.0.0

First release with the web dashboard.

- React dashboard served at `/` from the same origin as the API, with live
  stats, storage bars, sensor readings, and hand-rolled SVG sparklines with
  hover and keyboard readouts
- Background sampler and `GET /api/history` for the last hour of compact
  2-second history points; `/api/stats` now serves the sampler's latest
  snapshot
- FastAPI serves the built frontend (`web/dist`) at `/` alongside the API
- Polling pauses while the browser tab is hidden and catches up on return
- `GET /api/info`, `GET /api/stats`, and `GET /api/history` share the 1-second
  response cache and per-IP rate limit

### v0.1.0

First release of homelab-mon.

- FastAPI backend with `GET /api/info` and `GET /api/stats` powered by `psutil`
- Per-IP sliding-window rate limiting on `/api/*` with `429` and rate-limit
  headers
- 1-second in-memory TTL cache for API responses
- uv project setup (Python 3.14+) and `ruff` dev tooling

## Disclaimer

The API exposes host details including hostname, kernel version, CPU model,
disk layout, and temperatures. It is currently public with rate limiting but
no authentication — put it behind Cloudflare Access or keep it on a trusted
network before sharing the URL.

## License

MIT

Bug reports and suggestions welcome — open an issue.
