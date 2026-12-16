import { Router } from 'express';
import authRoutes from './auth.routes.js';
import tripRoutes from './trip.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'tripsplit-api' });
});

router.use('/auth', authRoutes);
router.use('/trips', tripRoutes);

export default router;
