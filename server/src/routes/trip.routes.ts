import { Router } from 'express';
import * as tripController from '../controllers/trip.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireTripMember, requireTripOwner } from '../middleware/tripAccess.js';
import { validateBody } from '../middleware/validate.js';
import { createTripSchema, joinTripSchema, updateTripSchema } from '../schemas/trip.schema.js';
import memberRoutes from './member.routes.js';
import stopRoutes from './stop.routes.js';
import expenseRoutes from './expense.routes.js';
import settlementRoutes from './settlement.routes.js';

const router = Router();

router.use(requireAuth);

router.get('/', tripController.listTrips);
router.post('/', validateBody(createTripSchema), tripController.createTrip);
router.post('/join', validateBody(joinTripSchema), tripController.joinTrip);

router.get('/:id', requireTripMember, tripController.getTrip);
router.patch('/:id', requireTripMember, requireTripOwner, validateBody(updateTripSchema), tripController.updateTrip);
router.delete('/:id', requireTripMember, requireTripOwner, tripController.deleteTrip);
router.get('/:id/summary', requireTripMember, tripController.getSummary);
router.get('/:id/summary/pdf', requireTripMember, tripController.getSummaryPdf);

router.use('/:id/members', memberRoutes);
router.use('/:id/stops', stopRoutes);
router.use('/:id/expenses', expenseRoutes);
router.use('/:id/settlements', settlementRoutes);

export default router;
