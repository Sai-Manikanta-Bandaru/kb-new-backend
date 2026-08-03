import express from 'express';
import {
  getBranches,
  getBranchById,
  createBranch,
  updateBranch,
  deleteBranch,
} from '../controllers/branchController.js';
import { protect, admin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/')
  .get(getBranches)
  .post(protect, admin, createBranch);

router.route('/:id')
  .get(getBranchById)
  .put(protect, admin, updateBranch)
  .delete(protect, admin, deleteBranch);

export default router;
