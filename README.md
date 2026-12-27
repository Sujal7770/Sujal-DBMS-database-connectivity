# CarePoint Patient Management

One Node.js server that serves the page and stores patient records in MySQL. No build step, no separate frontend host.

## Files
- `server.js` – server, API, and automatic table creation
- `public/index.html` – the form and records table
- `package.json` – dependencies and `npm start`
- `.env.example` – configuration template

## Run locally
1. Copy `.env.example` to `.env` and fill in either `DATABASE_URL` or the `DB_*` values (your Workbench login).
2. `npm install`
3. `npm start`
4. Open http://localhost:5000 and check http://localhost:5000/api/health

The database and the `patients` table are created automatically on first start.

## Deploy (any Node host: Render, Railway, Koyeb, a VPS, etc.)
1. Create a MySQL database on the host (or use an external one) and copy its connection URL.
2. Create a new Web Service from this folder/repo.
3. Build command: `npm install`  Start command: `npm start`
4. Add environment variable `DATABASE_URL` (add `DB_SSL=true` if the provider requires SSL).
5. Deploy, then open the service URL. Health check: `/api/health`.

The host sets `PORT` automatically. Do not use Vercel for this version, because it needs a long-running Node server.

## API
- `GET /api/patients` – list records
- `POST /api/patients` – save a record (`name` is required)
- `DELETE /api/patients/:id` – delete a record
- `GET /api/health` – database status

This is a learning project. It has no login or encryption, so add those before using real patient data.
