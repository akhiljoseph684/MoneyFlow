import { Router } from 'express';
import * as transactionController from '../controllers/transaction.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  createTransactionSchema,
  listTransactionsQuerySchema,
  transactionIdParamSchema,
} from '../validators/transaction.validator';

const router = Router();

router.use(authenticate);

router.post('/', validate({ body: createTransactionSchema }), transactionController.create);
router.get('/', validate({ query: listTransactionsQuerySchema }), transactionController.list);
router.get('/summary', transactionController.summary);
router.get('/:id', validate({ params: transactionIdParamSchema }), transactionController.getById);
router.delete('/:id', validate({ params: transactionIdParamSchema }), transactionController.remove);

export default router;
