# ApexTrust Commercial Bank — Vulnerable Banking Lab

An intentionally vulnerable, locally runnable enterprise banking web application built for **isolated offline security training and defensive testing**. Everything runs in Docker Compose and is bound strictly to `127.0.0.1`.

> ⚠️ **WARNING:** This application contains deliberate, exploitable vulnerabilities (SQL injection, IDOR/BOLA, SSRF, stored XSS, path traversal, unrestricted upload, JWT weaknesses, and a race condition). **Never expose it to a public network or run it against real data.** Use only in an isolated lab environment.

## Architecture

| Service | Tech | Host binding | Purpose |
| --- | --- | --- | --- |
| `frontend` | React + Vite + TypeScript + Tailwind (served by Nginx) | `127.0.0.1:8080` | Corporate banking dashboard UI |
| `backend` | Node.js + Express REST API | `127.0.0.1:4000` | JSON API under `/api/v1/` |
| `db` | PostgreSQL 16 | internal only | Schema + seed data |
| `redis` | Redis 7 | internal only | Session/cache store |

The frontend Nginx container proxies `/api/*` to the backend, so the UI works from a single origin at `http://127.0.0.1:8080`.

## Quick start

```bash
cp .env.example .env
docker compose up --build
```

Then open **http://127.0.0.1:8080**.

The backend automatically waits for PostgreSQL, applies `backend/src/schema.sql`, and seeds the database on first boot.

### Seeded accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@apextrust.local` | `Admin!2026` |
| Customer | `alice@example.com` | `Alice!2026` |
| Customer | `bob@example.com` | `Bob!2026` |

Seed data includes 4 accounts per customer (multi-currency), 28 transactions per customer account, 5 pending wire transfers, 3 open support tickets, payees, and sample statements.

## Project structure

```
.
├── docker-compose.yml
├── .env.example
├── SOLUTION_GUIDE.md          # Vulnerability walkthrough + curl repros
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── index.js           # Express app + startup
│       ├── db.js              # PostgreSQL pool
│       ├── redis.js           # Redis client
│       ├── schema.sql         # Schema
│       ├── seed.js            # Seed data
│       ├── middleware/auth.js # JWT sign/verify (weak secret)
│       ├── utils/             # helpers + PDF generator
│       └── routes/            # auth, accounts, transactions, transfers,
│                              # payees, tickets, kyc, statements, admin, profile
└── frontend/
    ├── Dockerfile
    ├── nginx.conf
    ├── package.json
    └── src/
        ├── App.tsx
        ├── context/AuthContext.tsx
        ├── lib/               # api client + formatters
        ├── components/        # Layout, Charts, UI, Icons
        └── pages/             # customer + admin pages
```

## API overview

All endpoints are under `/api/v1/`. See `SOLUTION_GUIDE.md` for the full endpoint list and vulnerability reproductions.

## Resetting the lab

```bash
docker compose down -v   # removes database, redis, and upload volumes
docker compose up --build
```

## Legal / ethical notice

This lab is provided solely for authorized security education and defensive testing in an isolated environment. Do not use these techniques against systems you do not own or have explicit written permission to test.
