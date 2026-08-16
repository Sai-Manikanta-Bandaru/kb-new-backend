import Branch from '../models/Branch.js';
import Organization from '../models/Organization.js';
import Zone from '../models/Zone.js';

// @desc    Get all branches
// @route   GET /api/branches
// @access  Public / Private
export const getBranches = async (req, res, next) => {
  try {
    const { organizationId, status, search } = req.query;
    const filter = {};

    if (organizationId) {
      filter.organizationId = organizationId;
    }

    if (status) {
      filter.status = status;
    }

    if (search) {
      filter.branchName = { $regex: search, $options: 'i' };
    }

    const branches = await Branch.find(filter)
      .populate('organizationId', 'name logo categoryId')
      .sort({ branchName: 1 });

    res.json({
      success: true,
      count: branches.length,
      data: branches,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single branch by ID
// @route   GET /api/branches/:id
// @access  Public / Private
export const getBranchById = async (req, res, next) => {
  try {
    const branch = await Branch.findById(req.params.id)
      .populate('organizationId', 'name logo categoryId');
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found' });
    }
    res.json({ success: true, data: branch });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new branch (creates default IN and OUT zones)
// @route   POST /api/branches
// @access  Private/Admin
export const createBranch = async (req, res, next) => {
  try {
    const { organizationId, branchName, address, city, state, status } = req.body;

    if (!organizationId) {
      return res.status(400).json({ success: false, message: 'Organization ID is required' });
    }

    const organization = await Organization.findById(organizationId);
    if (!organization) {
      return res.status(404).json({ success: false, message: 'Organization not found' });
    }

    const branch = await Branch.create({
      organizationId,
      branchName,
      address,
      city,
      state,
      status: status || 'active',
    });

    // Auto-create default IN and OUT zones for this branch
    await Zone.create([
      { branchId: branch._id, name: 'IN', description: 'Entry Zone' },
      { branchId: branch._id, name: 'OUT', description: 'Exit Zone' },
    ]);

    const populatedBranch = await branch.populate('organizationId', 'name logo');

    res.status(201).json({ success: true, data: populatedBranch });
  } catch (error) {
    next(error);
  }
};

// @desc    Update branch
// @route   PUT /api/branches/:id
// @access  Private/Admin
export const updateBranch = async (req, res, next) => {
  try {
    const { organizationId, branchName, address, city, state, status } = req.body;

    let branch = await Branch.findById(req.params.id);
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found' });
    }

    if (organizationId) {
      const organization = await Organization.findById(organizationId);
      if (!organization) {
        return res.status(404).json({ success: false, message: 'Organization not found' });
      }
      branch.organizationId = organizationId;
    }

    if (branchName) branch.branchName = branchName;
    if (address !== undefined) branch.address = address;
    if (city !== undefined) branch.city = city;
    if (state !== undefined) branch.state = state;
    if (status !== undefined) branch.status = status;

    await branch.save();

    const populatedBranch = await branch.populate('organizationId', 'name logo');
    res.json({ success: true, data: populatedBranch });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete branch
// @route   DELETE /api/branches/:id
// @access  Private/Admin
export const deleteBranch = async (req, res, next) => {
  try {
    const branch = await Branch.findById(req.params.id);
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found' });
    }

    // Delete associated zones and screens (or check first)
    const zones = await Zone.find({ branchId: req.params.id });
    const zoneIds = zones.map((z) => z._id);

    await Zone.deleteMany({ branchId: req.params.id });
    await branch.deleteOne();

    res.json({ success: true, message: 'Branch and its zones deleted successfully' });
  } catch (error) {
    next(error);
  }
};
