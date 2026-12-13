# Getting Started

1. Install Docker Desktop or Docker Engine with the Compose plugin.
2. Copy `assignment3/.env.example` to `assignment3/.env` and set private values for `DEMO_USER_PASSWORD` and `JWT_SECRET`.
3. From the repository root, run `cd assignment3` and then `docker compose up --build -d`.
4. Open <http://localhost:3128>.
5. Sign in with a demo actor ID from the root README and the password in `.env`.

The API supports session-cookie authentication at `/api/v1/auth/session` and short-lived bearer JWTs at `/api/v1/auth/jwt`. The seed password is stored only as a scrypt hash. All application API routes except health and authentication require a verified identity. Do not use fictional demo accounts with real financial data.

To stop the services, run `docker compose down`. To reset the local sample database, use `docker compose down -v`; this permanently removes the Compose MongoDB volume.

## Submission notes

The course specification requests the URL of the private GitHub repository through the course LMS. The connected account currently has no private FinOps repository; the existing `finops-enterprise` repository is public. Do not submit a public repository URL when private visibility is required. Confirm the correct private destination before uploading the source.

The supplied workspace also did not contain the original Assignment 4 source or Keycloak/Google provider credentials. This implementation adds local session/JWT authentication and security audit records, but cannot claim that the absent identity-provider setup has been restored.
