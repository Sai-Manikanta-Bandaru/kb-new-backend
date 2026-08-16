import express from 'express';
import {
  getContents,
  getContentById,
  createContent,
  updateContent,
  deleteContent,
} from '../controllers/contentController.js';
import {
  publishContent,
  reorderScreenPlayback,
} from '../controllers/screenContentController.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { uploadMedia } from '../middleware/uploadMiddleware.js';
import {
  validateCreateContent,
  validatePublishContent,
  validateReorderContent,
} from '../validations/contentValidation.js';

const router = express.Router();

// Bulk publish endpoint (convenience alias)
router.post(
  '/bulk-publish',
  protect,
  admin,
  uploadMedia.single('file'),
  publishContent
);

// Reorder endpoint (convenience alias)
router.post(
  '/reorder',
  protect,
  admin,
  validateReorderContent,
  reorderScreenPlayback
);

router
  .route('/')
  .get(getContents)
  .post(
    protect,
    admin,
    uploadMedia.single('file'),
    validateCreateContent,
    createContent
  );

router
  .route('/:id')
  .get(getContentById)
  .put(
    protect,
    admin,
    uploadMedia.single('file'),
    updateContent
  )
  .delete(protect, admin, deleteContent);

export default router;
