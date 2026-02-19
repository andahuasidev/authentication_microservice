import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { requireAuth } from '../middleware/authMiddleware';
import { validate, RegisterUserSchema, LoginUserSchema, RefreshTokenSchema, LogoutSchema } from '../middleware/validation';
import { authLimiter } from '../middleware/rateLimiter';

const router = Router();

// POST /v1/auth/register
router.post('/register', validate(RegisterUserSchema), AuthController.register);

// POST /v1/auth/login
router.post('/login', authLimiter, validate(LoginUserSchema), AuthController.login);

// POST /v1/auth/refresh
router.post('/refresh', authLimiter, validate(RefreshTokenSchema), AuthController.refresh);

// POST /v1/auth/logout  (requires valid access token in header, body has refresh token)
router.post('/logout', validate(LogoutSchema), AuthController.logout);

// GET  /v1/auth/me
router.get('/me', requireAuth, AuthController.me);

export default router;
