# FinOps Enterprise — Assignment 5

Academic financial operations simulation for the fictional Northbridge Commercial Bank. This release extends the available Assignment 3 baseline with external-service integration, six MongoDB-backed reports, CSV/PDF export, session and JWT authentication, role checks, audit events, automated tests, and a Docker Compose deployment.

## Source baseline and scope

The available repository contained Assignments 1–3 but no Assignment 4 source or provider configuration. The Assignment 5 code therefore adds a local session/JWT authentication layer and a security audit collection; it cannot preserve or verify the missing Keycloak and Google sign-in implementation. Configure those providers only after obtaining the original Assignment 4 settings and approved client credentials. The local sample identities are fictional and must not be used with real financial data.

## Run locally

1. Install Docker Desktop or Docker Engine with the Compose plugin.
2. Copy `assignment3/.env.example` to `assignment3/.env` and replace the demo password and JWT secret with private values.
3. From the repository root, run:

   ```bash
   cd assignment3
   docker compose up --build -d
   ```

4. Open <http://localhost:3128> and sign in with one of the actor IDs below and the `DEMO_USER_PASSWORD` value from `.env`.

Stop the services with `docker compose down`. `docker compose down -v` permanently clears the local demonstration database volume.

## Demo actor IDs

| Role | Actor ID |
| --- | --- |
| System Administrator | `ACTOR-SYSTEM-001` |
| Manager | `ACTOR-MANAGER-001` |
| Operations Reviewer | `ACTOR-OPERATIONS-001` |
| Senior Reviewer | `ACTOR-SENIOR-001` |
| Compliance Reviewer | `ACTOR-COMPLIANCE-001` |
| Risk Analyst | `ACTOR-RISK-001` |
| Auditor | `ACTOR-AUDITOR-001` |
| Customer | `ACTOR-CUSTOMER-001` |

The seed creates scrypt password hashes. The browser uses a `HttpOnly`, `SameSite=Lax` session cookie; the API also supports short-lived bearer JWTs through `POST /api/v1/auth/jwt`. Actor identity and role are resolved from MongoDB on each protected request. The API rejects identity supplied only through `X-Actor-Id`.

## Assignment 5 features

- A separate simulated financial service supports health, account verification, idempotent transaction submission, status, and exchange rates.
- Integration management supports service health, connection settings, history, details, request timeouts, safe URL checks, and credential redaction.
- Financial, transaction, client, risk, approval, and integration reports use existing MongoDB records and respect filters and report permissions.
- CSV and PDF exports use the selected report and filters. CAD and USD values remain separate.
- Customer endpoints and reports are limited to the assigned `clientId`.
- Authentication events and integration configuration changes are written to the `AuditEvent` collection. `GET /api/v1/audit` is limited to System Administrators and Auditors.

## Automated checks

Run in `assignment3/`:

```bash
npm ci
npm test -w @finops/server
npm test -w @finops/web
npm run build -w @finops/web
```

The server's MongoDB workflow tests run only when `TEST_MONGO_URI` points to an isolated test database. The Compose test profile provides that database and simulated external service:

```bash
docker compose up -d mongo mongo-init financial-service
docker compose --profile test run --rm test
```

The test suite drops the selected `TEST_MONGO_URI` database. Never point it at the demonstration database.

## CI/CD and submission

`.github/workflows/ci-cd.yml` runs frontend tests/build, JavaScript validation, Compose validation, image builds, and the isolated MongoDB backend workflow tests. Publishing and deployment require successful CI and GitHub/deployment secrets. A green run must be confirmed on the actual target repository before claiming CI/CD evidence.

Import `assignment3/postman/FinOps-Assignment-5.postman_collection.json` into Postman. See [GETTING_STARTED.md](GETTING_STARTED.md), [assignment3/README.md](assignment3/README.md), and [the user guide](assignment3/docs/USER-GUIDE.md).

The original Assignment 4 source, Keycloak/Google provider configuration, a runnable Docker engine, and an identified private GitHub destination were not included in the supplied workspace. The delivered code does not claim successful container execution, external identity-provider testing, screenshots, or a GitHub Actions run unless those checks are completed in the target environment.
