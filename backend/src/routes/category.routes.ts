import { Router } from 'express';
import * as categoryController from '../controllers/category.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  categoryIdParamSchema,
  createCategorySchema,
  listCategoriesQuerySchema,
  updateCategorySchema,
} from '../validators/category.validator';

const router = Router();

router.use(authenticate);

router.post('/', validate({ body: createCategorySchema }), categoryController.create);
router.get('/', validate({ query: listCategoriesQuerySchema }), categoryController.list);
router.put(
  '/:id',
  validate({ params: categoryIdParamSchema, body: updateCategorySchema }),
  categoryController.update
);
router.delete('/:id', validate({ params: categoryIdParamSchema }), categoryController.remove);

export default router;
