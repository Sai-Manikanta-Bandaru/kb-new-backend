import { body } from 'express-validator';
import mongoose from 'mongoose';
import { validateRequest } from '../middleware/validateRequest.js';

export const validateCreateContent = [
  body('organizationId')
    .notEmpty()
    .withMessage('organizationId is required')
    .custom((val) => mongoose.Types.ObjectId.isValid(val))
    .withMessage('organizationId must be a valid MongoDB ObjectId'),
  body('title').optional().isString().trim(),
  body('imageDuration')
    .optional()
    .isNumeric()
    .withMessage('imageDuration must be a number'),
  body('status')
    .optional()
    .isIn(['active', 'inactive'])
    .withMessage('status must be active or inactive'),
  validateRequest,
];

export const validatePublishContent = [
  body()
    .custom((body) => {
      const hasContent = body.contentIds || body.contentId;
      if (!hasContent) {
        throw new Error('contentIds or contentId is required');
      }

      const hasTarget =
        body.screenIds ||
        body.screenId ||
        body.zoneIds ||
        body.zones ||
        body.branchIds ||
        body.organizationId;
      if (!hasTarget) {
        throw new Error(
          'At least one target scope is required (screenIds, screenId, zoneIds, branchIds, or organizationId)'
        );
      }
      return true;
    }),
  body('publishStatus')
    .optional()
    .isIn(['draft', 'published'])
    .withMessage('publishStatus must be draft or published'),
  body('status')
    .optional()
    .isIn(['active', 'inactive'])
    .withMessage('status must be active or inactive'),
  validateRequest,
];

export const validateReorderContent = [
  body('items')
    .isArray({ min: 1 })
    .withMessage('items must be a non-empty array'),
  body('items.*.displayOrder')
    .isNumeric()
    .withMessage('displayOrder must be a number'),
  validateRequest,
];
