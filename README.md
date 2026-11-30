# HEURIX Sheet Library

Web application for browsing, previewing, and downloading **Sky: Children of the Light** 15-key music sheets, powered by a static frontend on GitHub Pages, an edge authentication/caching proxy on Cloudflare Workers, and a private Cloudflare R2 bucket.

---

## Architecture

- **Frontend (`src/`)**: React 19, TypeScript, Vite, Tailwind CSS (Dracula theme), mobile-first UI with 2-column grid and compact list view modes, client-side ZIP bundling (`fflate`), and Web Audio preview.
- **Edge Proxy (`worker/`)**: Cloudflare Worker handling `User + Password` authentication, HMAC-SHA256 bearer tokens, per-IP rate limiting, Edge CDN caching, and copyright audit logging (`IP`, geo metadata, `User-Agent`, device ID) into a private R2 prefix (`_audit_logs/`).
- **Storage**: Private Cloudflare R2 bucket storing sharded catalog indexes (`web_index/`), normalized `.txt` sheets (`01_clean_sheets/`), and native instrument `.wav` samples (`instruments/`).

---

## Key Features

- **Fast Sharded Catalog Search & Filters**:
  - Progressive loading (`index_free.json` first, followed by sharded `index_chunks/`).
  - Filter by title language (`Vietnamese`, `English / Latin`, `CJK`), tier (`Free`, `Premium`, `Unknown`), source (`Sky Native`, `MIDI 15-Key`), **24 instruments**, 12 major keys (`C`–`B`), difficulty, and sustain profile.
- **Mobile-First Views & Batch Export**:
  - Switch between **2-column card grid** and **compact list** layout (persisted in `localStorage`).
  - Download individual `.txt` sheets or pack selected/filtered sheets into a `.zip` archive directly in the browser.
- **Studio-Grade Web Audio Preview**:
  - Plays native Sky 15-key `.wav` samples (with semitone `playbackRate` pitch shifting) and studio-sampled instruments via `smplr` (`SplendidGrandPiano`, `Versilian`, `Mellotron`, `Smolken`), with automatic family-sample fallback.
  - Supports sheet-recommended defaults or custom user overrides (instrument, key transposition, speed `0.5x–2.0x`, and `Quick Tap` / `Short Hold` / `Full Sustain` modes).
- **Acoustic Instrument & Location Recommendations**:
  - Ranks compatible instruments using sheet metrics (`NPS`, polyphony, `Low Interval Limit`, `sustainRatio`, and 8-key scale matching) and suggests in-game Sky key locations.
- **Access Control & Audit Trail**:
  - Role separation via `ADMIN_USERS`: standard viewer accounts can browse, preview, and download sheets, while `/admin/logs` is restricted to admin accounts and `/files/_audit_logs/*` is blocked (`403`).

---

## Local Development

### 1. Frontend

```sh
npm install
npm run dev
```

Build production bundle:

```sh
npx tsc -b && npm run build
```

### 2. Worker (Local Secrets Only)

Create a local gitignored `worker/.dev.vars` file (never commit credentials):

```ini
TOKEN_SECRET=<random-64-char-hex-secret>
AUTH_USERS_JSON={"<admin-user>":"<strong-password>","<viewer-user>":"<viewer-password>"}
ADMIN_USERS=<admin-user>
```

---

## Deployment

### 1. Cloudflare Worker (`worker/`)

1. Keep your R2 bucket **Private** (leave **Public Development URL** disabled).
2. Configure the bucket name and allowed origins in `worker/wrangler.toml`.
3. Authenticate Wrangler (via `npx wrangler login` or `CLOUDFLARE_API_TOKEN`) and upload secrets from your local environment:

```sh
cd worker
npx wrangler secret put TOKEN_SECRET
npx wrangler secret put AUTH_USERS_JSON
npx wrangler deploy
```

Note the deployed Worker URL (`https://<worker-name>.<your-subdomain>.workers.dev`).

### 2. GitHub Pages

1. In your GitHub repository: **Settings → Pages → Build and deployment → Source** → select **GitHub Actions**.
2. In **Settings → Secrets and variables → Actions → Variables**: add `VITE_API_BASE_URL` set to your deployed Worker URL (no trailing slash). If omitted, users can still enter the Worker URL manually on the login screen.
3. Run or push to `main` to trigger the GitHub Actions deployment workflow.

---

## Security Notes

- Never commit `.env`, `.env.*`, `worker/.dev.vars`, API tokens, or user credentials to Git.
- Audit logs are stored inside the private R2 bucket under `_audit_logs/YYYY-MM-DD/` and are inaccessible via `/files/*`.
