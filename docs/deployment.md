# Local deployment and production evolution

## Current local topology

Docker Compose runs three services: PostgreSQL 16, Express API and Nginx-hosted React SPA. `.env` is required at the repository root. The Compose database URL uses the service hostname `postgres`; when running the API directly on the host, use `localhost` instead.

## Local commands

```powershell
Copy-Item .env.example .env
docker compose up --build -d
docker compose exec backend npm run seed
docker compose ps
docker compose logs -f backend
```

Open `http://localhost:5173` and check `http://localhost:4000/api/health`.

Stop without deleting persistent database data:

```powershell
docker compose down
```

## Production target (not deployed)

- Build immutable frontend/backend images and scan them before release.
- Place Nginx/CDN/WAF and regional load balancing in front of stateless API replicas.
- Use managed PostgreSQL with backups, PITR, monitoring, pooling and a tested leader/follower failover design.
- Keep secrets in a secret manager and require TLS.
- Add readiness/liveness probes, graceful shutdown, migration gates and rollback procedures.
- Add Redis, broker, workers and payment adapter only with clear ownership, SLOs and operational runbooks.
- Run blue/green or rolling deployments with backward-compatible schema changes.

No public deployment URL or production topology is claimed for this repository.
