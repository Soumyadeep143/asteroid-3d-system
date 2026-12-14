# Deployment report — Asteroid Orbit Lab

## Live

| Piece | URL | Platform | Deploy trigger |
| --- | --- | --- | --- |
| Console | https://asteroid-orbit-lab.vercel.app | Vercel, project `prj_IRPrmAGuSDSpdGLVWyPode3ITAGS`, root `frontend` | push to `main` |
| API | https://asteroid-3d-api.onrender.com | Render, service `srv-dcf864k0916s73a7cfhg`, root `backend`, `render.yaml` | push to `main` (Render GitHub app) |
| API docs | https://asteroid-3d-api.onrender.com/docs | Render | — |
| Repository | https://github.com/Soumyadeep143/asteroid-3d-system | GitHub | — |

## Configuration

- **Vercel** — `REACT_APP_API_BASE_URL=https://asteroid-3d-api.onrender.com`, baked at build
  time. Build `npm run build`, output `build`, SPA rewrite to `index.html`, immutable caching on
  `/static/*`, `nosniff` / `X-Frame-Options: DENY` / strict referrer policy on everything else.
- **Render** — `ALLOWED_ORIGINS` (production origin plus `http://localhost:3000`),
  `ALLOWED_ORIGIN_REGEX` for Vercel preview hosts, `PYTHON_VERSION`, `MAX_PAGE_SIZE=500`,
  `DEFAULT_PAGE_SIZE=50`, `NEIGHBOUR_K=200`, `PREDICTION_DB_PATH` (ephemeral).
- **No secret is committed.** The deploy credentials (GitHub push token, Vercel token, Render API
  key) live in the user's vault and were read into sandbox files only for `git push` and for
  read-only API checks.

## Verified against production, 13 December 2026

| Check | Result |
| --- | --- |
| `GET /health` | `200`, `status: ok`, model `rf-120x16-20261213`, dataset 79,089 rows, uptime reported |
| `GET /api/dataset/summary` | 79,089 rows, 11 classes, ranges for a/e/i/H/period, flags 17,013 NEO / 1,515 PHA / 1,000 >1 km |
| `GET /api/asteroids?limit=1` | `total: 79089`, one full 26-field record |
| `GET /api/model` | accuracy 0.9898, macro F1 0.8994, weighted F1 0.9896, 11 per-class rows, importances a 0.5473 / e 0.2927 / i 0.16 |
| `POST /api/predict` | `Amor` at 99.78% for a=2.55, e=0.11, i=6.2 with neighbour evidence |
| CORS from `https://asteroid-orbit-lab.vercel.app` | origin echoed |
| CORS from `http://localhost:3000` | origin echoed (used for local QA) |
| CORS from an unknown origin | no `access-control-allow-origin` header |

## Deploy process

1. Push to `main`. Vercel builds the frontend and Render rebuilds the API from the same commit —
   neither is triggered by hand.
2. Verify the live console loads the new bundle and that `/api/dataset/summary` answers with the
   row count the HUD shows.

## Limitations that affect the deployment

- Render's free instance sleeps after 15 minutes idle. The first request afterwards takes 30–60 s;
  the UI shows the offline banner only after its own 10 s health timeout, so a cold start reads as
  "API unreachable" for a moment before it recovers.
- Prediction history is SQLite on an ephemeral disk and resets on restart. Set
  `PREDICTION_DB_PATH` to a mounted persistent disk to keep it.
- Vercel deployment-specific URLs sit behind Vercel SSO; the project domain above is the
  shareable one.
- No custom domain.

## Status at the end of this pass

Checked 14 December 02:08 IST.

**Live frontend:** commit f08289a, bundle `main.b9dd2a7d.js`, deployment created 19:45:36 IST on
13 December. Every push since then has created no deployment record for this project.

**Pushed and not deployed** (eight pushes): af690e6, da6929d, 19ae8a2, 1493e24, 5629b5b, ef1a723,
5cf0653, 05d1eaa.

**Backend:** deploys normally on the same pushes. `GET /api/sbdb/search?q=Eros` answered from
`asteroid-3d-api.onrender.com` minutes after the commit that added it, with the same repository and
the same push.

**Why no deployment is created.** The GitHub commit status says it plainly. For every push after
f08289a the Vercel status on the commit is `failure`, with the target URL

    https://vercel.com/soumyadeep143s-projects?upgradeToPro=build-rate-limit

so the webhook reaches Vercel, Vercel refuses the build at the account level, and a refused build
creates no deployment record. f08289a carries `success` with a deployment URL, which is the last
build that was allowed. This is not a broken git link, not a missing GitHub App grant, and not the
per-day deployment cap: it is a build rate limit on the account.

Check any commit with:

    GET https://api.github.com/repos/Soumyadeep143/asteroid-3d-system/commits/<sha>/status

**Status: IMPLEMENTING.** Everything after f08289a is verified against a local production build
(`REACT_APP_API_BASE_URL=https://asteroid-3d-api.onrender.com`, served on :3000 because the API's
CORS allowlist names that origin) and against the live API, not against the live site:

- twelve viewports, identical HUD values, no overflow, no console errors, classifier, catalogue
  search and the no-WebGL path all exercised (`npm run qa`, report in `/downloads/qa/r13`);
- orbit-diagram labels clear of each other, of the Sun and of the marker (`npm run qa:labels`);
- desktop CLS with a resolved record 0.3246 -> 0.0593 and the default view 0.2048 -> 0.0671, both
  before-and-after on the same recorder and the same host;
- frontend 32 tests, backend 20 tests, both suites green; production build clean with CI=true.

Not measured, and not claimed: any absolute performance figure from this host (one CPU, software
WebGL), and any figure at all for lower-end Android until it comes from a quiet host or a device.

## Build artifact check (14 December 2026)

`vercel build --prod` was run locally against the pulled production environment, so the artifact below
is the one that would ship, at no deployment-record cost.

    python3 scripts/check_deployment_artifact.py

    artifact: /downloads/asteroid-3d-system/.vercel/output
    files in artifact: 31
    functions directory: absent (static-only build)
    filePathMap entries: 0
    build-time-public variables scanned: 3 file(s), secret-shaped: 0
    credential-shaped values in artifact: 0
    PASS

**This project is static-only.** There is no serverless function, so there is no `filePathMap` at
all: the packaging failure mode that ships a function's whole directory tree does not apply here.
The FastAPI service is deployed on Render, not as a Vercel function, and it holds no credentials in
the browser bundle.

The other failure mode does apply, because Create React App inlines every `REACT_APP_*` variable into
the bundle at build time. The check therefore enumerates those variables from the pulled production
env and the tracked examples (0 secret-shaped) and then scans every file in the artifact, including
the shipped JavaScript, for credential shapes on the value: Google, OpenAI, Anthropic, GitHub, AWS,
Slack, JWTs, private-key blocks, Supabase service_role, Postgres URIs with a password, Vercel OIDC
tokens. Placeholders are excused only within 20 characters of the match.

**The control has been made to fail.**
- Negative control: an OpenAI-shaped key planted in a copy of the bundle ->
  `1 credential-shaped value`, `openai-key at static/static/js/main.0d3c6323.js`, exit 1.
- Self-test (`python3 scripts/test_check_artifact.py`): all eleven provider patterns are detected
  from realistic key shapes, placeholder lines are not reported, and a real key beyond the
  placeholder window is still reported. Exit 0 on the current scanner.

**Tracked environment files:** `backend/.env.example`, `frontend/.env.example`, `.env.example`. All
three hold placeholders only, no values. No `.env.local` containing `VERCEL_OIDC_TOKEN` is present in
the repository root, and `.vercel/` (which holds the pulled production environment) is gitignored.

`.vercelignore` is in place at the repository root. It applies at upload, not at build: a local build
does not demonstrate that it works, and the file says so.
