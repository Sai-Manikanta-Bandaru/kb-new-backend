import express from 'express';
import {
  getScreens,
  getScreenById,
  createScreen,
  updateScreen,
  deleteScreen,
} from '../controllers/screenController.js';
import {
  getScreenPlaybackContent,
  reorderScreenPlayback,
} from '../controllers/screenContentController.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { validateReorderContent } from '../validations/contentValidation.js';

const router = express.Router();

// Screen Playback Queue API (Digital Signage Player API)
router.get('/:screenId/content', getScreenPlaybackContent);

// Reorder Screen Playback Queue API
router.put(
  '/:screenId/reorder',
  protect,
  admin,
  validateReorderContent,
  reorderScreenPlayback
);

router.route('/')
  .get(getScreens)
  .post(protect, admin, createScreen);

router.route('/:id')
  .get(getScreenById)
  .put(protect, admin, updateScreen)
  .delete(protect, admin, deleteScreen);

export default router;
