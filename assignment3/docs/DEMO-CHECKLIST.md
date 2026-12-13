# Assignment 5 Demonstration Checklist

Start the complete application with `docker compose up --build -d`, sign in with a seeded demo account, and use only the fictional sample records. Capture genuine browser screenshots during the demonstration and save them under `docs/screenshots/` before submission. Screenshots are not included as completed evidence in this source archive.

1. Show the Operations Dashboard and existing client, account, transaction, risk, and approval functionality.
2. Show a transaction blocked before its risk and approval requirements are satisfied.
3. Complete approval, process an eligible transaction, and show its external reference.
4. Open Integration Overview and run the external service connection test.
5. Open Service Configuration as `ACTOR-SYSTEM-001` and show the endpoint, timeout, and enabled setting.
6. Verify a simulated account and retrieve simulated exchange rates using the Postman collection.
7. Open Integration History, filter by operation/status/date, and inspect one sanitized Integration Details record.
8. Open Reporting Overview and visit each of the six report categories.
9. Apply report filters and show that the summary, chart, and table respond to them.
10. Export a filtered report as CSV and PDF.
11. Show role-specific report/API denial, customer scoping to the assigned sample client, User Management, and the RBAC role page.
12. Show the backend tests and frontend production build.
13. Show the GitHub Actions run, container build/publish result, and deployment health check when deployment secrets are configured.
14. Restart Compose without deleting its volume and confirm persisted transactions, approvals, integration logs, and configuration.

Never present sample data as live bank data. The application data and simulated identities are fictional. Local session/JWT authentication is implemented; Keycloak and Google sign-in require the original Assignment 4 provider configuration and credentials, which were not available in this workspace.
