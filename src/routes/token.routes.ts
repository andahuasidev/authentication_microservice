import { Router } from 'express';
import { TokenController } from '../controllers/token.controller';
import { validate, VerifyTokenSchema } from '../middleware/validation';
import { authLimiter } from '../middleware/rateLimiter';

const router = Router();

// POST /v1/token/verify
// Used by other microservices to validate a token via HTTP call.
// Note: for production at scale, prefer JWKS local verification instead.
router.post('/verify', authLimiter, validate(VerifyTokenSchema), TokenController.verify);

export default router;
