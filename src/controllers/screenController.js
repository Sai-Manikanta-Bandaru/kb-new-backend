import Screen from '../models/Screen.js';
import ScreenContent from '../models/ScreenContent.js';
import Zone from '../models/Zone.js';

// @desc    Get all screens
// @route   GET /api/screens
// @access  Public / Private
export const getScreens = async (req, res, next) => {
  try {
    const { zoneId, branchId, isOnline, status, search } = req.query;
    const filter = {};

    if (zoneId) {
      filter.zoneId = zoneId;
    } else if (branchId) {
      const zones = await Zone.find({ branchId }).select('_id');
      filter.zoneId = { $in: zones.map((z) => z._id) };
    }

    if (isOnline !== undefined) {
      filter.isOnline = isOnline === 'true';
    }

    if (status) {
      filter.status = status;
    }

    if (search) {
      filter.$or = [
        { screenName: { $regex: search, $options: 'i' } },
        { deviceId: { $regex: search, $options: 'i' } },
      ];
    }

    const screens = await Screen.find(filter)
      .populate({
        path: 'zoneId',
        select: 'name branchId',
        populate: {
          path: 'branchId',
          select: 'branchName organizationId',
        },
      })
      .sort({ screenName: 1 });

    res.json({
      success: true,
      count: screens.length,
      data: screens,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single screen by ID with playback content list
// @route   GET /api/screens/:id
// @access  Public / Private
export const getScreenById = async (req, res, next) => {
  try {
    const screen = await Screen.findById(req.params.id).populate({
      path: 'zoneId',
      select: 'name branchId',
      populate: {
        path: 'branchId',
        select: 'branchName organizationId',
      },
    });

    if (!screen) {
      return res.status(404).json({ success: false, message: 'Screen not found' });
    }

    // Retrieve active playing content list sorted by displayOrder
    const playlist = await ScreenContent.find({
      screenId: screen._id,
      status: 'active',
      publishStatus: 'published',
    })
      .sort({ displayOrder: 1, createdAt: 1 })
      .populate('contentId');

    res.json({
      success: true,
      data: {
        ...screen.toObject(),
        playlist,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new screen
// @route   POST /api/screens
// @access  Private/Admin
export const createScreen = async (req, res, next) => {
  try {
    const { zoneId, screenName, deviceId, resolution, orientation, isOnline, status } = req.body;

    if (!zoneId) {
      return res.status(400).json({ success: false, message: 'Zone ID is required' });
    }

    const zoneExists = await Zone.findById(zoneId);
    if (!zoneExists) {
      return res.status(404).json({ success: false, message: 'Zone not found' });
    }

    const existingDevice = await Screen.findOne({ deviceId });
    if (existingDevice) {
      return res.status(400).json({ success: false, message: 'Device ID already exists' });
    }

    const screen = await Screen.create({
      zoneId,
      screenName,
      deviceId,
      resolution: resolution || '1920x1080',
      orientation: orientation || 'landscape',
      isOnline: isOnline !== undefined ? isOnline : true,
      status: status || 'active',
    });

    const populatedScreen = await screen.populate({
      path: 'zoneId',
      select: 'name branchId',
    });

    res.status(201).json({ success: true, data: populatedScreen });
  } catch (error) {
    next(error);
  }
};

// @desc    Update screen
// @route   PUT /api/screens/:id
// @access  Private/Admin
export const updateScreen = async (req, res, next) => {
  try {
    const { zoneId, screenName, deviceId, resolution, orientation, isOnline, status } = req.body;

    let screen = await Screen.findById(req.params.id);
    if (!screen) {
      return res.status(404).json({ success: false, message: 'Screen not found' });
    }

    if (zoneId) {
      const zoneExists = await Zone.findById(zoneId);
      if (!zoneExists) {
        return res.status(404).json({ success: false, message: 'Zone not found' });
      }
      screen.zoneId = zoneId;
    }

    if (deviceId && deviceId !== screen.deviceId) {
      const deviceExists = await Screen.findOne({ deviceId });
      if (deviceExists) {
        return res.status(400).json({ success: false, message: 'Device ID already exists' });
      }
      screen.deviceId = deviceId;
    }

    if (screenName) screen.screenName = screenName;
    if (resolution !== undefined) screen.resolution = resolution;
    if (orientation !== undefined) screen.orientation = orientation;
    if (isOnline !== undefined) screen.isOnline = isOnline;
    if (status !== undefined) screen.status = status;

    await screen.save();

    const populatedScreen = await screen.populate({
      path: 'zoneId',
      select: 'name branchId',
    });

    res.json({ success: true, data: populatedScreen });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete screen
// @route   DELETE /api/screens/:id
// @access  Private/Admin
export const deleteScreen = async (req, res, next) => {
  try {
    const screen = await Screen.findById(req.params.id);
    if (!screen) {
      return res.status(404).json({ success: false, message: 'Screen not found' });
    }

    // Delete associated screen content mappings
    await ScreenContent.deleteMany({ screenId: req.params.id });

    await screen.deleteOne();
    res.json({ success: true, message: 'Screen and its assigned screen contents deleted successfully' });
  } catch (error) {
    next(error);
  }
};

