import { Router } from 'express';
import * as settlementController from '../controllers/settlement.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireTripMember } from '../middleware/tripAccess.js';
import { validateBody } from '../middleware/validate.js';
import { markSettlementPaidSchema } from '../schemas/settlement.schema.js';

const router = Router({ mergeParams: true });

router.use(requireAuth, requireTripMember);

router.get('/', settlementController.getSettlementPlan);
router.post('/', validateBody(markSettlementPaidSchema), settlementController.markPaid);
router.delete('/:settlementId', settlementController.undoPaid);

export default router;
