import { z, ZodSchema } from 'zod';
import type { Request, Response, NextFunction } from 'express';
import { Errors } from '../utils/errors';

/** Validate req.body against a Zod schema. */
export function validate<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ');
      return next(Errors.badRequest(`Validation failed – ${details}`));
    }
    req.body = result.data;
    next();
  };
}

// ─── Shared schemas ───────────────────────────────────────────────────────────

export const RegisterUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(1).max(100).optional(),
});

export const LoginUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});

export const LogoutSchema = z.object({
  refreshToken: z.string().min(1),
});

export const RegisterAppSchema = z.object({
  name: z.string().min(1).max(100),
  scopes: z.array(z.string()).optional(),
});

export const AppAuthSchema = z.object({
  clientId: z.string().uuid(),
  clientSecret: z.string().min(1),
  grantType: z.literal('client_credentials'),
});

export const VerifyTokenSchema = z.object({
  token: z.string().min(1),
});
