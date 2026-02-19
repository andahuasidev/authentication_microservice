import type { Request, Response, NextFunction } from 'express';
import { tokenService } from '../services/token.service';
import { getJwks } from '../utils/keyManager';

export const TokenController = {
  /**
   * POST /v1/token/verify
   *
   * Called by OTHER microservices to validate an access token.
   * Returns the decoded payload on success.
   *
   * Other services can use this endpoint (synchronous HTTP) OR
   * fetch the JWKS and verify locally (preferred for high throughput).
   */
  async verify(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = await tokenService.verifyAccessToken(req.body.token);
      res.json({ data: { valid: true, payload } });
    } catch {
      // Return structured 200 so caller doesn't need to catch 401
      res.json({ data: { valid: false, payload: null } });
    }
  },
};

export const WellKnownController = {
  /**
   * GET /.well-known/jwks.json
   *
   * Standard JWKS endpoint.
   * Other microservices download the public key set here and can
   * verify JWTs LOCALLY without calling this service on each request.
   */
  async jwks(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const keys = await getJwks();
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.json(keys);
    } catch (err) {
      next(err);
    }
  },
};
