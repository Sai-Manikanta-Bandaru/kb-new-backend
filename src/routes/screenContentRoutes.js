import express from 'express';
import {
  publishContent,
  getScreenContents,
  unpublishContent,
} from '../controllers/screenContentController.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { validatePublishContent } from '../validations/contentValidation.js';

const router = express.Router();

router.post(
  '/publish',
  protect,
  admin,
  validatePublishContent,
  publishContent
);

router.get('/', getScreenContents);

router
  .route('/:id')
  .delete(protect, admin, unpublishContent);

router.post('/:id/unpublish', protect, admin, unpublishContent);

export default router;
