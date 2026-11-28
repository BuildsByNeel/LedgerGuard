# LedgerGuard

Multi-tenant billing engine. Week 1: RS256 login, API gateway, one database per company, dashboard.
Week 2: idempotent payments (Redis lock, MongoDB transaction, unique ledger indexes).

## Requirements
Node.js 20.6 or newer, and Docker Desktop (for MongoDB).

## Run
```bash
npm install
docker compose up -d                  # MongoDB (replica set) and Redis
cp server/.env.example server/.env    # Windows: copy server\.env.example server\.env
npm run keys
npm run seed                          # wait ~15s after starting Docker
npm run dev:server                    # terminal 1
npm run dev:client                    # terminal 2, open http://localhost:5173
```

Demo logins (password `Demo@1234`): `admin@companya.test`, `admin@companyb.test`

## Check
```bash
npm run typecheck
npm test        # downloads a temporary MongoDB the first time
```

`npm test` needs Redis running (`docker compose up -d`). With the server running, `npm run load`
checks tenant switching under load. `npm run seed` resets the demo payments.

## How a payment works
Redis lock -> check payment id -> transaction (mark invoice paid + add ledger entry) -> release lock.
If anything fails inside the transaction, nothing is saved.

## How a request flows
React -> `/api/invoices` -> gateway verifies the RS256 token -> finds the company in `lg_master`
-> opens that company's database -> returns only its invoices.
