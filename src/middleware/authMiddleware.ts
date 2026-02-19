import type { Request, Response, NextFunction } from 'express';
import { tokenService } from '../services/token.service';
import { Errors } from '../utils/errors';
import type { AccessTokenPayload } from '../types';

// Augment Express Request to carry the decoded token payload
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AccessTokenPayload;
    }
  }
}

/** Require a valid Bearer access token. Attaches payload to req.auth. */
export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return next(Errors.unauthorized('Missing Bearer token'));
  }

  const token = header.slice(7);
  try {
    req.auth = await tokenService.verifyAccessToken(token);
    next();
  } catch (err) {
    next(err);
  }
}

/** Require the calling token to have ADMIN role (user grant only). */
export function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (req.auth?.role !== 'ADMIN') {
    return next(Errors.forbidden('Administrator access required'));
  }
  next();
}
