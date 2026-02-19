# Authentication Microservice

JWT authentication microservice (RS256) for apps and users.
Provides token issuance, validation, refresh, and a JWKS endpoint so other
microservices can verify tokens **locally** without round-trips.

---

## Architecture

```
PostgreSQL ← Prisma ORM ← Auth Service → Redis (refresh tokens / blacklist)
                               │
                    ┌──────────┴───────────┐
                    ▼                      ▼
             User Auth                App Auth
          (email/password)        (client_id/secret)
```

**JWT algorithm:** RS256 (asymmetric RSA-2048)
- Private key → signs tokens (kept only here)
- Public key → verifies tokens (shared with every other service)

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Generate RSA key pair (run once)
node scripts/generate-keys.js

# 3. Copy and fill environment variables
cp .env.example .env

# 4. Run infrastructure (Postgres + Redis)
docker-compose up postgres redis -d

# 5. Run database migrations
npm run prisma:migrate

# 6. Start in development mode
npm run dev
```

Or run everything at once with Docker:

```bash
docker-compose up --build
```

---

## API Reference

### Authentication – Users

| Method | Path                  | Auth     | Description                          |
|--------|-----------------------|----------|--------------------------------------|
| POST   | /v1/auth/register     | –        | Register a new user                  |
| POST   | /v1/auth/login        | –        | Login → returns token pair           |
| POST   | /v1/auth/refresh      | –        | Rotate refresh token → new pair      |
| POST   | /v1/auth/logout       | Bearer   | Revoke tokens                        |
| GET    | /v1/auth/me           | Bearer   | Current user profile                 |

**Login example:**
```bash
curl -X POST http://localhost:3000/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"secret1234"}'
```

Response:
```json
{
  "data": {
    "accessToken": "eyJhbGciOiJSUzI1NiJ9...",
    "refreshToken": "a3f2c1...",
    "expiresIn": 900,
    "tokenType": "Bearer"
  }
}
```

---

### Authentication – Client Apps (Client Credentials)

| Method | Path                      | Auth        | Description                     |
|--------|---------------------------|-------------|---------------------------------|
| POST   | /v1/apps/token            | –           | App login → returns token pair  |
| POST   | /v1/apps                  | Bearer+ADMIN| Register a new client app       |
| GET    | /v1/apps                  | Bearer+ADMIN| List registered apps            |
| DELETE | /v1/apps/:id              | Bearer+ADMIN| Deactivate an app               |
| POST   | /v1/apps/:id/rotate-secret| Bearer+ADMIN| Rotate app secret               |

**App token request:**
```bash
curl -X POST http://localhost:3000/v1/apps/token \
  -H "Content-Type: application/json" \
  -d '{
    "grantType": "client_credentials",
    "clientId": "<uuid>",
    "clientSecret": "<secret>"
  }'
```

---

### Token Utilities

| Method | Path                     | Description                                  |
|--------|--------------------------|----------------------------------------------|
| POST   | /v1/token/verify         | Validate a token (for other microservices)   |
| GET    | /.well-known/jwks.json   | Public keys – JWKS format                   |
| GET    | /health                  | Health check                                 |

---

## How Other Microservices Interact

Other services in your ecosystem can authenticate tokens in **two ways**:

### Option 1 – Local Verification (recommended for production)

Each service downloads the RSA **public key** once and verifies JWTs locally.
No network call needed per request → zero added latency.

```js
// Node.js example (using jsonwebtoken)
import jwt from 'jsonwebtoken';
import axios from 'axios';

// At startup: fetch & cache public keys
const { data: jwks } = await axios.get('http://auth-service/.well-known/jwks.json');
const publicKey = convertJwksToPem(jwks.keys[0]); // use jwk-to-pem package

// Per request: verify locally
function verifyToken(token) {
  return jwt.verify(token, publicKey, {
    algorithms: ['RS256'],
    issuer: 'auth-microservice',
  });
}
```

The JWKS endpoint includes `Cache-Control: public, max-age=3600` so keys are
automatically cached by HTTP clients and proxies.

### Option 2 – Remote Verification (simpler, higher latency)

Call `/v1/token/verify` with the raw token:

```bash
curl -X POST http://auth-service/v1/token/verify \
  -H "Content-Type: application/json" \
  -d '{"token": "<access_token>"}'
```

Response when valid:
```json
{
  "data": {
    "valid": true,
    "payload": {
      "sub": "user-uuid",
      "grant": "user",
      "role": "USER",
      "jti": "...",
      "exp": 1234567890
    }
  }
}
```

Response when invalid/expired:
```json
{ "data": { "valid": false, "payload": null } }
```

### Recommended Middleware Pattern (for downstream services)

```ts
// middleware/auth.ts  (drop this in any Express service)
import jwt from 'jsonwebtoken';

const PUBLIC_KEY = process.env.AUTH_PUBLIC_KEY; // PEM string

export function requireAuth(req, res, next) {
  const token = req.headers.authorization?.slice(7);
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    req.auth = jwt.verify(token, PUBLIC_KEY, {
      algorithms: ['RS256'],
      issuer: 'auth-microservice',
    });
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}
```

### Service-to-Service Communication

Microservices can authenticate themselves using the **Client Credentials** flow:

```
Service A                       Auth Service              Service B
   │                                  │                        │
   │── POST /v1/apps/token ──────────►│                        │
   │◄── { accessToken } ─────────────│                        │
   │                                  │                        │
   │── GET /resource  Authorization: Bearer <token> ─────────►│
   │                   (B verifies locally via JWKS)           │
```

---

## Token Payload

**User access token:**
```json
{
  "sub": "<userId>",
  "jti": "<unique-id>",
  "type": "access",
  "grant": "user",
  "role": "USER",
  "iss": "auth-microservice",
  "iat": 1700000000,
  "exp": 1700000900
}
```

**App access token:**
```json
{
  "sub": "<appId>",
  "jti": "<unique-id>",
  "type": "access",
  "grant": "app",
  "scopes": ["read:orders", "write:invoices"],
  "iss": "auth-microservice",
  "iat": 1700000000,
  "exp": 1700000900
}
```

---

## Security Notes

- Private key is **never** stored in the database or logged.
- Client secrets are stored as **bcrypt hashes** (cost 12).
- Refresh tokens are stored as **SHA-256 hashes** in DB + Redis.
- Logout blacklists the JTI in Redis until natural expiry.
- Rate limiting: 20 req/15min on auth endpoints, 120 req/min globally.
- All inputs validated with Zod schemas.

---

## Project Structure

```
src/
├── app.ts                    Express entry point
├── config/
│   ├── index.ts              Env validation & config object
│   ├── database.ts           Prisma singleton
│   └── redis.ts              Redis client + helpers
├── controllers/
│   ├── auth.controller.ts
│   ├── apps.controller.ts
│   └── token.controller.ts   (includes WellKnown)
├── middleware/
│   ├── authMiddleware.ts     Bearer token guard + admin guard
│   ├── errorHandler.ts       Global error handler
│   ├── rateLimiter.ts        Rate limiting
│   └── validation.ts         Zod schema validation
├── routes/
│   ├── auth.routes.ts
│   ├── apps.routes.ts
│   ├── token.routes.ts
│   └── wellKnown.routes.ts
├── services/
│   ├── auth.service.ts       User registration / login / logout
│   ├── app.service.ts        Client app CRUD + auth
│   └── token.service.ts      JWT issue / verify / rotate / revoke
├── scripts/
│   └── seedAdmin.ts          Bootstrap first admin user
├── types/index.ts
└── utils/
    ├── errors.ts             HttpError factory
    └── keyManager.ts         PEM / JWKS loading & caching
prisma/
└── schema.prisma
scripts/
└── generate-keys.js          RSA key pair generator
keys/                         (gitignored – mount as Docker volume)
```
