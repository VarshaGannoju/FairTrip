import { Router } from 'express';
import * as stopController from '../controllers/stop.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireTripMember } from '../middleware/tripAccess.js';
import { validateBody } from '../middleware/validate.js';
import { createStopSchema, reorderStopsSchema, updateStopSchema } from '../schemas/stop.schema.js';

const router = Router({ mergeParams: true });

router.use(requireAuth, requireTripMember);

router.get('/', stopController.listStops);
router.post('/', validateBody(createStopSchema), stopController.createStop);
router.patch('/reorder', validateBody(reorderStopsSchema), stopController.reorderStops);
router.patch('/:stopId', validateBody(updateStopSchema), stopController.updateStop);
router.delete('/:stopId', stopController.deleteStop);

export default router;
