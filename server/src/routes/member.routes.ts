import { Router } from 'express';
import * as memberController from '../controllers/member.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireTripMember, requireTripOwner } from '../middleware/tripAccess.js';
import { validateBody } from '../middleware/validate.js';
import { inviteMemberSchema, updateMemberSchema } from '../schemas/member.schema.js';

const router = Router({ mergeParams: true });

router.use(requireAuth, requireTripMember);

router.get('/', memberController.listMembers);
router.post('/', requireTripOwner, validateBody(inviteMemberSchema), memberController.inviteMember);
router.patch(
  '/:memberId',
  requireTripOwner,
  validateBody(updateMemberSchema),
  memberController.updateMember
);
router.delete('/:memberId', requireTripOwner, memberController.removeMember);

export default router;
