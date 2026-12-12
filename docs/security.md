# Security model and hardening status

## Current controls

- Passwords are hashed with bcrypt before persistence.
- JWT access tokens are signed with `JWT_ACCESS_SECRET`; configure a random secret of at least 32 characters.
- Admin endpoints use server-side role middleware.
- Booking cancellation verifies resource ownership on the server.
- Zod validates request bodies and search query values.
- Prisma parameterizes database operations.
- Helmet, CORS allowlisting, JSON payload size limits and a global rate limiter are enabled.
- `.env` is excluded from Git; `.env.example` contains placeholders only.

## Important limitations

- Refresh-token issuance, rotation, revocation and secure HttpOnly cookie handling are not implemented.
- The frontend currently stores the access token in localStorage. XSS prevention and a stronger token storage strategy are required before production.
- AuditLog exists in the schema but routes do not yet write audit events.
- No WAF, bot management, MFA, CSRF token flow, security scanning pipeline, or external identity provider is configured.
- No payment-card data is collected or stored; there is no real payment integration.

## Production requirements

Use TLS everywhere, managed secret storage, key rotation, short-lived access tokens, refresh-token reuse detection, MFA for administrators, CSP, strict CORS origins, abuse detection, request correlation, security event auditing, dependency/SAST/DAST scanning, backups and incident response procedures. Never log passwords, JWTs, payment credentials or unnecessary personal information.

Review applicable Indian privacy and payment regulations with qualified counsel and payment providers before launch. This document is an engineering checklist, not legal advice.
