import { Router } from 'express';
import { WellKnownController } from '../controllers/token.controller';

const router = Router();

// GET /.well-known/jwks.json
// Public endpoint – other services download the RSA public key here.
router.get('/jwks.json', WellKnownController.jwks);

export default router;
