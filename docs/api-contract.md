# REST API contract

Base URL `/api`; JSON. Protected routes require `Authorization: Bearer <access-token>`.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | `{name,email,password}`; returns user + JWT |
| POST | `/auth/login` | Public | `{email,password}`; returns user + JWT |
| GET | `/events` | Public | Upcoming events |
| GET | `/events/search?q=&category=&from=&to=&minPrice=&maxPrice=` | Public | Filter upcoming events (price bounds are integer paise) |
| GET | `/events/:id` | Public | Event detail |
| POST | `/events` | Admin | Create event |
| PUT | `/events/:id` | Admin | Update event |
| DELETE | `/events/:id` | Admin | Delete only without booking history |
| POST | `/events/:id/add-seats` | Admin | `{seats}` positive integer |
| POST | `/events/:id/book` | User | `{tickets}` (integer 1–10) and required `Idempotency-Key` header |
| GET | `/bookings/me` | User | Current user's bookings |
| POST | `/bookings/:id/cancel` | Owner | Cancel before event start; requires `Idempotency-Key` |

Errors use `{error, details?}`: 400 validation, 401 unauthenticated, 403 forbidden, 404 missing resource, 409 conflict/inventory/idempotency and 500 unexpected error. Money is integer paise.

Interactive Swagger UI is served at `/api/docs`; the machine-readable OpenAPI document is `/api/openapi.json`.
