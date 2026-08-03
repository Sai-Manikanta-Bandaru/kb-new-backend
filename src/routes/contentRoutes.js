import express from 'express';
import {
  getContents,
  getContentById,
  createContent,
  updateContent,
  reorderContents,
  deleteContent,
  bulkPublishContent,
} from '../controllers/contentController.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { uploadMedia } from '../middleware/uploadMiddleware.js';

const router = express.Router();

// Bulk publish endpoint
router.post('/bulk-publish', protect, admin, uploadMedia.single('file'), bulkPublishContent);

// Reorder endpoint
router.post('/reorder', protect, admin, reorderContents);

router.route('/')
  .get(getContents)
  .post(protect, admin, uploadMedia.single('file'), createContent);

router.route('/:id')
  .get(getContentById)
  .put(protect, admin, updateContent)
  .delete(protect, admin, deleteContent);

export default router;
