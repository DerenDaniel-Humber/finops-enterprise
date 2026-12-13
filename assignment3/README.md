# FinOps Enterprise — Assignment 5 Application

This directory contains the React frontend, Express API, MongoDB data model, simulated external financial service, tests, and Docker Compose configuration.

## Start the application

Copy `.env.example` to `.env` and replace the demo password and JWT secret. Then run:

```bash
docker compose up --build -d
```

Open <http://localhost:3128>. Use a demo actor ID from the repository root README and the value of `DEMO_USER_PASSWORD` from `.env`. The sample actors share that password. They are fictional test identities only.

## Authentication and security

- `POST /api/v1/auth/session` issues an eight-hour `HttpOnly`, `SameSite=Lax` session cookie.
- `POST /api/v1/auth/jwt` issues a signed bearer token that expires after 15 minutes.
- `GET /api/v1/auth/me` returns the authenticated actor. `POST /api/v1/auth/logout` revokes the session cookie.
- Passwords are stored as scrypt hashes. JWT secrets must contain at least 32 characters.
- Protected API routes resolve the active actor and role from MongoDB. A user-provided `X-Actor-Id` header is ignored.
- Customers can read only their assigned account and transaction information, and financial/transaction reports.
- Authentication events and integration configuration changes are recorded in `AuditEvent`. `GET /api/v1/audit` is restricted to System Administrators and Auditors.

The original Assignment 4 repository source and provider settings were not available. This implementation supplies local session/JWT authentication; it does not restore or claim configured Keycloak or Google authentication. Do not use the demo configuration for real users or financial data.

## Assignment 5 API

The external service runs separately at `financial-service:4100`. It simulates account verification, idempotent transfers, transaction status, exchange rates, and a health check. Existing risk and sequential approval checks remain before external transaction submission.

The Integration Management and Reporting pages use MongoDB records. Six reports are available: financial, transactions, clients, risk, approvals, and integrations. Relevant filters are applied to results and CSV/PDF exports; CAD and USD totals remain separate.

Import `postman/FinOps-Assignment-5.postman_collection.json` into Postman. Authenticate first via `/auth/session` for cookie requests or `/auth/jwt` and set the returned bearer token for JWT requests.

## Test and build

```bash
npm ci
npm test -w @finops/server
npm test -w @finops/web
npm run build -w @finops/web
```

The MongoDB workflow tests run only when `TEST_MONGO_URI` targets an isolated test database. Docker Compose provides the test profile:

```bash
docker compose up -d mongo mongo-init financial-service
docker compose --profile test run --rm test
```

The tests delete the selected test database. Never use the development database for `TEST_MONGO_URI`.

## Known verification limits

The current workspace has no Docker Engine, MongoDB daemon, or browser binary available. Frontend unit tests, local backend security tests, syntax checks, and a production frontend build can run here. The Docker stack and MongoDB-backed workflow suite must be run on a machine with Docker. A successful remote CI run and application screenshots have not been captured. The available `finops-enterprise` GitHub repository is public; no private FinOps destination was identified.
