import { z } from 'zod';

// Validate required environment variables at startup
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().default('3000'),

  // Database
  DATABASE_URL: z.string(),

  // Redis
  REDIS_URL: z.string().default('redis://localhost:6379'),

  // JWT – paths to PEM files (generated via scripts/generate-keys.sh)
  JWT_PRIVATE_KEY_PATH: z.string().default('./keys/private.pem'),
  JWT_PUBLIC_KEY_PATH: z.string().default('./keys/public.pem'),

  // Token TTLs (seconds)
  ACCESS_TOKEN_TTL: z.string().default('900'),       // 15 min
  REFRESH_TOKEN_TTL: z.string().default('604800'),   // 7 days

  // Admin bootstrap
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(12).optional(),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('[Config] Invalid environment variables:\n', parsed.error.format());
  process.exit(1);
}

const env = parsed.data;

export const config = {
  env: env.NODE_ENV,
  port: parseInt(env.PORT, 10),

  db: {
    url: env.DATABASE_URL,
  },

  redis: {
    url: env.REDIS_URL,
  },

  jwt: {
    privateKeyPath: env.JWT_PRIVATE_KEY_PATH,
    publicKeyPath: env.JWT_PUBLIC_KEY_PATH,
    accessTokenTtl: parseInt(env.ACCESS_TOKEN_TTL, 10),
    refreshTokenTtl: parseInt(env.REFRESH_TOKEN_TTL, 10),
    algorithm: 'RS256' as const,
    issuer: 'auth-microservice',
  },

  admin: {
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
  },
} as const;
