# FinOps Enterprise User Guide

## Launch and sign in

Copy `.env.example` to `.env`, set private values for `DEMO_USER_PASSWORD` and `JWT_SECRET`, then run `docker compose up --build -d`. Open <http://localhost:3128> and sign in with a demo actor ID from the repository root README and the password in `.env`. All sample actors use that password. Do not use these fictional identities with real financial data.

The browser uses a secure session cookie. The API also provides short-lived JWT authentication for clients that prefer bearer tokens. Sign out to revoke the browser session.

## Integration walkthrough

1. Open Integration Overview and select **Test Connection**.
2. Sign in as `ACTOR-SYSTEM-001` to view or update Service Configuration.
3. Open Integration History and select an integration ID to inspect its sanitized request and response summary.
4. Create a transfer from an active demo account. Complete any required risk approvals, then process the transaction. A successful transfer receives an external reference.
5. Use the Postman collection to verify a simulated account and retrieve exchange rates.

## Reports

1. Open Reporting Overview and choose a report. Customers are sent directly to Financial Report and can also open Transaction Report.
2. Apply the available date, status, currency, transaction type, risk, account, or client filter.
3. Check that summary cards, charts, and MongoDB-backed records match the selected filters.
4. Select **Export CSV** or **Export PDF** to download the filtered report.
5. Use Integration Report to review external request totals, success/failure counts, and response times.

## Roles and security

The eight Assignment 5 roles are System Administrator, Manager, Operations Reviewer, Senior Reviewer, Compliance Reviewer, Risk Analyst, Auditor, and Customer. Configuration changes require System Administrator access. Customers can read only their assigned accounts, transactions, and financial/transaction reports. The API checks identity and role on the server and ignores client-supplied actor IDs.

Authentication and integration configuration changes are written to the security audit collection. System Administrators and Auditors can read the audit log at `/api/v1/audit`.

The original Assignment 4 files and external identity-provider settings were not supplied. Local session/JWT authentication is implemented; Keycloak and Google authentication are not configured in this workspace.

## Troubleshooting

- If a service is unavailable, check `docker compose ps` and `docker compose logs financial-service api`.
- If MongoDB is not ready, wait for `mongo-init` to finish.
- If reports are empty, create sample transactions or run the demo seed.
- The local Compose database is disposable. `docker compose down -v` permanently deletes its volume.
