import { Router } from 'express';
import { AppsController } from '../controllers/apps.controller';
import { requireAuth, requireAdmin } from '../middleware/authMiddleware';
import { authLimiter } from '../middleware/rateLimiter';
import { validate, RegisterAppSchema, AppAuthSchema } from '../middleware/validation';

const router = Router();

// POST /v1/apps/token  – Client Credentials grant (no user session needed)
router.post('/token', authLimiter, validate(AppAuthSchema), AppsController.authenticate);

// All routes below require an authenticated admin user
// POST /v1/apps
router.post('/', requireAuth, requireAdmin, validate(RegisterAppSchema), AppsController.register);

// GET /v1/apps
router.get('/', requireAuth, requireAdmin, AppsController.list);

// DELETE /v1/apps/:id
router.delete('/:id', requireAuth, requireAdmin, AppsController.deactivate);

// POST /v1/apps/:id/rotate-secret
router.post('/:id/rotate-secret', requireAuth, requireAdmin, AppsController.rotateSecret);

export default router;
