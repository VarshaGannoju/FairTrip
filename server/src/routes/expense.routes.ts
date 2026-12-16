import { Router } from 'express';
import * as expenseController from '../controllers/expense.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireTripMember } from '../middleware/tripAccess.js';
import { validateBody } from '../middleware/validate.js';
import { createExpenseSchema, updateExpenseSchema } from '../schemas/expense.schema.js';

const router = Router({ mergeParams: true });

router.use(requireAuth, requireTripMember);

router.get('/', expenseController.listExpenses);
router.post('/', validateBody(createExpenseSchema), expenseController.createExpense);
router.patch('/:expenseId', validateBody(updateExpenseSchema), expenseController.updateExpense);
router.delete('/:expenseId', expenseController.deleteExpense);

export default router;
