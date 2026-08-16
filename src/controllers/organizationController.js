import Organization from '../models/Organization.js';
import Branch from '../models/Branch.js';
import Category from '../models/Category.js';
import fs from 'fs';
import path from 'path';

// @desc    Get all organizations
// @route   GET /api/organizations
// @access  Public / Private
export const getOrganizations = async (req, res, next) => {
  try {
    const { categoryId, status, search } = req.query;
    const filter = {};

    if (categoryId) {
      filter.categoryId = categoryId;
    }

    if (status) {
      filter.status = status;
    }

    if (search) {
      filter.name = { $regex: search, $options: 'i' };
    }

    const organizations = await Organization.find(filter)
      .populate('categoryId', 'name icon')
      .sort({ name: 1 });

    res.json({
      success: true,
      count: organizations.length,
      data: organizations,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single organization by ID
// @route   GET /api/organizations/:id
// @access  Public / Private
export const getOrganizationById = async (req, res, next) => {
  try {
    const organization = await Organization.findById(req.params.id).populate('categoryId', 'name icon');
    if (!organization) {
      return res.status(404).json({ success: false, message: 'Organization not found' });
    }
    res.json({ success: true, data: organization });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new organization
// @route   POST /api/organizations
// @access  Private/Admin
export const createOrganization = async (req, res, next) => {
  try {
    const { categoryId, name, description, status } = req.body;
    let logoPath = '';

    if (categoryId) {
      const categoryExists = await Category.findById(categoryId);
      if (!categoryExists) {
        return res.status(404).json({ success: false, message: 'Category not found' });
      }
    }

    if (req.file) {
      logoPath = `/uploads/logos/${req.file.filename}`;
    }

    const organization = await Organization.create({
      categoryId,
      name,
      description,
      logo: logoPath,
      status: status || 'active',
    });

    const populatedOrg = await organization.populate('categoryId', 'name icon');

    res.status(201).json({ success: true, data: populatedOrg });
  } catch (error) {
    next(error);
  }
};

// @desc    Update organization
// @route   PUT /api/organizations/:id
// @access  Private/Admin
export const updateOrganization = async (req, res, next) => {
  try {
    const { categoryId, name, description, status } = req.body;

    let organization = await Organization.findById(req.params.id);
    if (!organization) {
      return res.status(404).json({ success: false, message: 'Organization not found' });
    }

    if (categoryId) {
      const categoryExists = await Category.findById(categoryId);
      if (!categoryExists) {
        return res.status(404).json({ success: false, message: 'Category not found' });
      }
      organization.categoryId = categoryId;
    }

    if (req.file) {
      // If previous logo exists, delete old file
      if (organization.logo) {
        const oldPath = path.join(process.cwd(), organization.logo);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
      organization.logo = `/uploads/logos/${req.file.filename}`;
    }

    if (name) organization.name = name;
    if (description !== undefined) organization.description = description;
    if (status !== undefined) organization.status = status;

    await organization.save();

    const populatedOrg = await organization.populate('categoryId', 'name icon');
    res.json({ success: true, data: populatedOrg });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete organization
// @route   DELETE /api/organizations/:id
// @access  Private/Admin
export const deleteOrganization = async (req, res, next) => {
  try {
    const organization = await Organization.findById(req.params.id);
    if (!organization) {
      return res.status(404).json({ success: false, message: 'Organization not found' });
    }

    // Check if any branches belong to this organization
    const branchCount = await Branch.countDocuments({ organizationId: req.params.id });
    if (branchCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete organization. ${branchCount} branch(es) belong to this organization.`,
      });
    }

    // Unlink logo file if present
    if (organization.logo) {
      const oldPath = path.join(process.cwd(), organization.logo);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }

    await organization.deleteOne();
    res.json({ success: true, message: 'Organization removed successfully' });
  } catch (error) {
    next(error);
  }
};
