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

**Live:** commit f08289a, deployment created 19:45:36 IST, bundle `main.b9dd2a7d.js`. Commit
26c0236 (QA harness only, no app change) is not deployed.

**IMPLEMENTING.** The live URL serves commit 328d949 (bundle main.af060aab.js, verified 19:16 IST).
Commits 41eec00 and 3773375 are pushed but not deployed: the Vercel Hobby account reached its
100-deployments-per-day cap at 19:13:48 IST and pushes now create no deployment record. The next
slot frees at 16:08 IST on 14 December.

Verified on the deployed build: twelve viewports with identical HUD values and no overflow, mobile
Lighthouse 69 / 91 / 96 / 92. Verified on the current build locally: accessibility 100, SEO 100,
button-name, color-contrast and robots-txt all passing, twelve viewports still agreeing with the
API. Desktop Lighthouse has not been run. `font-size` still fails on the canvas and SVG annotation
text.
