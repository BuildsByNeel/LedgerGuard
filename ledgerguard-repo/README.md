# LedgerGuard

Multi-tenant billing engine. Week 1: RS256 login, API gateway, one database per company, dashboard.

## Requirements
Node.js 20.6 or newer, and Docker Desktop (for MongoDB).

## Run
```bash
npm install
docker compose up -d                  # MongoDB (replica set, needed for transactions)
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

## How a request flows
React -> `/api/invoices` -> gateway verifies the RS256 token -> finds the company in `lg_master`
-> opens that company's database -> returns only its invoices.
