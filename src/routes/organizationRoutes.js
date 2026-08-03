import express from 'express';
import {
  getOrganizations,
  getOrganizationById,
  createOrganization,
  updateOrganization,
  deleteOrganization,
} from '../controllers/organizationController.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { uploadLogo } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.route('/')
  .get(getOrganizations)
  .post(protect, admin, uploadLogo.single('logo'), createOrganization);

router.route('/:id')
  .get(getOrganizationById)
  .put(protect, admin, uploadLogo.single('logo'), updateOrganization)
  .delete(protect, admin, deleteOrganization);

export default router;
