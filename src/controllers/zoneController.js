import Zone from '../models/Zone.js';
import Branch from '../models/Branch.js';
import Screen from '../models/Screen.js';

// @desc    Get all zones
// @route   GET /api/zones
// @access  Public / Private
export const getZones = async (req, res, next) => {
  try {
    const { branchId, status, search } = req.query;
    const filter = {};

    if (branchId) {
      filter.branchId = branchId;
    }

    if (status) {
      filter.status = status;
    }

    if (search) {
      filter.name = { $regex: search, $options: 'i' };
    }

    const zones = await Zone.find(filter)
      .populate('branchId', 'branchName organizationId')
      .sort({ name: 1 });

    res.json({
      success: true,
      count: zones.length,
      data: zones,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single zone by ID
// @route   GET /api/zones/:id
// @access  Public / Private
export const getZoneById = async (req, res, next) => {
  try {
    const zone = await Zone.findById(req.params.id)
      .populate('branchId', 'branchName organizationId');
    if (!zone) {
      return res.status(404).json({ success: false, message: 'Zone not found' });
    }
    res.json({ success: true, data: zone });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new zone
// @route   POST /api/zones
// @access  Private/Admin
export const createZone = async (req, res, next) => {
  try {
    const { branchId, name, description, status } = req.body;

    if (!branchId) {
      return res.status(400).json({ success: false, message: 'Branch ID is required' });
    }

    const branch = await Branch.findById(branchId);
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found' });
    }

    const zone = await Zone.create({
      branchId,
      name,
      description,
      status: status || 'active',
    });

    const populatedZone = await zone.populate('branchId', 'branchName organizationId');
    res.status(201).json({ success: true, data: populatedZone });
  } catch (error) {
    next(error);
  }
};

// @desc    Update zone
// @route   PUT /api/zones/:id
// @access  Private/Admin
export const updateZone = async (req, res, next) => {
  try {
    const { branchId, name, description, status } = req.body;

    let zone = await Zone.findById(req.params.id);
    if (!zone) {
      return res.status(404).json({ success: false, message: 'Zone not found' });
    }

    if (branchId) {
      const branch = await Branch.findById(branchId);
      if (!branch) {
        return res.status(404).json({ success: false, message: 'Branch not found' });
      }
      zone.branchId = branchId;
    }

    if (name) zone.name = name;
    if (description !== undefined) zone.description = description;
    if (status !== undefined) zone.status = status;

    await zone.save();

    const populatedZone = await zone.populate('branchId', 'branchName organizationId');
    res.json({ success: true, data: populatedZone });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete zone
// @route   DELETE /api/zones/:id
// @access  Private/Admin
export const deleteZone = async (req, res, next) => {
  try {
    const zone = await Zone.findById(req.params.id);
    if (!zone) {
      return res.status(404).json({ success: false, message: 'Zone not found' });
    }

    const screenCount = await Screen.countDocuments({ zoneId: req.params.id });
    if (screenCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete zone. ${screenCount} screen(s) belong to this zone.`,
      });
    }

    await zone.deleteOne();
    res.json({ success: true, message: 'Zone deleted successfully' });
  } catch (error) {
    next(error);
  }
};
