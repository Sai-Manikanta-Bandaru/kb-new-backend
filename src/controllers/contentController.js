import Content from '../models/Content.js';
import Screen from '../models/Screen.js';
import Zone from '../models/Zone.js';
import fs from 'fs';
import path from 'path';

// Helper to determine media type from mimetype or file extension
const getMediaTypeFromFile = (file) => {
  const mime = file.mimetype;
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  const ext = path.extname(file.originalname).toLowerCase();
  if (['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'].includes(ext)) return 'image';
  return 'video';
};

// @desc    Get content items
// @route   GET /api/contents
// @access  Public / Private
export const getContents = async (req, res, next) => {
  try {
    const { screenId, mediaType, status, search } = req.query;
    const filter = {};

    if (screenId) filter.screenId = screenId;
    if (mediaType) filter.mediaType = mediaType;
    if (status) filter.status = status;
    if (search) filter.title = { $regex: search, $options: 'i' };

    const contents = await Content.find(filter)
      .populate({
        path: 'screenId',
        select: 'screenName deviceId zoneId',
      })
      .sort({ displayOrder: 1, createdAt: 1 });

    res.json({
      success: true,
      count: contents.length,
      data: contents,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single content item
// @route   GET /api/contents/:id
// @access  Public / Private
export const getContentById = async (req, res, next) => {
  try {
    const content = await Content.findById(req.params.id).populate('screenId');
    if (!content) {
      return res.status(404).json({ success: false, message: 'Content not found' });
    }
    res.json({ success: true, data: content });
  } catch (error) {
    next(error);
  }
};

// @desc    Upload & Create content for a single screen
// @route   POST /api/contents
// @access  Private/Admin
export const createContent = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Media file is required' });
    }

    const { screenId, title, imageDuration, status } = req.body;

    if (!screenId) {
      return res.status(400).json({ success: false, message: 'screenId is required' });
    }

    const screen = await Screen.findById(screenId);
    if (!screen) {
      return res.status(404).json({ success: false, message: 'Target screen not found' });
    }

    const mediaType = getMediaTypeFromFile(req.file);
    const fileUrl = `/uploads/content/${req.file.filename}`;

    // Get max display order for this screen
    const lastContent = await Content.findOne({ screenId }).sort({ displayOrder: -1 });
    const nextOrder = lastContent ? lastContent.displayOrder + 1 : 1;

    const content = await Content.create({
      screenId,
      title: title || req.file.originalname,
      mediaType,
      fileUrl,
      displayOrder: nextOrder,
      imageDuration: imageDuration ? Number(imageDuration) : 10,
      status: status || 'active',
    });

    res.status(201).json({ success: true, data: content });
  } catch (error) {
    next(error);
  }
};

// @desc    Update content details
// @route   PUT /api/contents/:id
// @access  Private/Admin
export const updateContent = async (req, res, next) => {
  try {
    const { title, displayOrder, imageDuration, status } = req.body;

    let content = await Content.findById(req.params.id);
    if (!content) {
      return res.status(404).json({ success: false, message: 'Content not found' });
    }

    if (title) content.title = title;
    if (displayOrder !== undefined) content.displayOrder = Number(displayOrder);
    if (imageDuration !== undefined) content.imageDuration = Number(imageDuration);
    if (status !== undefined) content.status = status;

    await content.save();

    res.json({ success: true, data: content });
  } catch (error) {
    next(error);
  }
};

// @desc    Reorder content items on a screen
// @route   POST /api/contents/reorder
// @access  Private/Admin
export const reorderContents = async (req, res, next) => {
  try {
    const { items } = req.body; // Expecting array of { contentId, displayOrder }

    if (!Array.isArray(items)) {
      return res.status(400).json({ success: false, message: 'items array is required' });
    }

    const updatePromises = items.map((item) =>
      Content.findByIdAndUpdate(item.contentId, { displayOrder: item.displayOrder }, { new: true })
    );

    await Promise.all(updatePromises);

    res.json({ success: true, message: 'Content display order updated successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete content item
// @route   DELETE /api/contents/:id
// @access  Private/Admin
export const deleteContent = async (req, res, next) => {
  try {
    const content = await Content.findById(req.params.id);
    if (!content) {
      return res.status(404).json({ success: false, message: 'Content not found' });
    }

    // Check if other content records reference the same physical file before deleting from disk
    const otherReferences = await Content.countDocuments({
      fileUrl: content.fileUrl,
      _id: { $ne: content._id },
    });

    if (otherReferences === 0 && content.fileUrl) {
      const filePath = path.join(process.cwd(), content.fileUrl);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await content.deleteOne();

    res.json({ success: true, message: 'Content removed successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    ⭐ Bulk Content Publishing (Category ➔ Org ➔ Branches ➔ Zones ➔ Screens ➔ Upload)
// @route   POST /api/contents/bulk-publish
// @access  Private/Admin
export const bulkPublishContent = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Media file is required for bulk publishing' });
    }

    let { screenIds, branchIds, zones, zoneIds, title, imageDuration, status } = req.body;

    // Parse JSON strings if passed via FormData
    if (typeof screenIds === 'string') {
      try { screenIds = JSON.parse(screenIds); } catch (e) { screenIds = screenIds.split(','); }
    }
    if (typeof branchIds === 'string') {
      try { branchIds = JSON.parse(branchIds); } catch (e) { branchIds = branchIds.split(','); }
    }
    if (typeof zones === 'string') {
      try { zones = JSON.parse(zones); } catch (e) { zones = zones.split(','); }
    }
    if (typeof zoneIds === 'string') {
      try { zoneIds = JSON.parse(zoneIds); } catch (e) { zoneIds = zoneIds.split(','); }
    }

    let targetScreenIds = [];

    // Option 1: Direct selection of screen IDs
    if (Array.isArray(screenIds) && screenIds.length > 0) {
      targetScreenIds = screenIds;
    } else {
      // Option 2: Target via selection of branchIds and zones/zoneIds
      const zoneFilter = {};
      if (Array.isArray(branchIds) && branchIds.length > 0) {
        zoneFilter.branchId = { $in: branchIds };
      }
      if (Array.isArray(zoneIds) && zoneIds.length > 0) {
        zoneFilter._id = { $in: zoneIds };
      } else if (Array.isArray(zones) && zones.length > 0) {
        zoneFilter.name = { $in: zones };
      }

      const matchingZones = await Zone.find(zoneFilter).select('_id');
      const matchingZoneIds = matchingZones.map((z) => z._id);

      const matchingScreens = await Screen.find({ zoneId: { $in: matchingZoneIds }, status: 'active' }).select('_id');
      targetScreenIds = matchingScreens.map((s) => s._id);
    }

    if (targetScreenIds.length === 0) {
      // Cleanup uploaded file if no targets found
      const filePath = path.join(process.cwd(), `/uploads/content/${req.file.filename}`);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      return res.status(400).json({ success: false, message: 'No target screens found for the specified selection' });
    }

    const mediaType = getMediaTypeFromFile(req.file);
    const fileUrl = `/uploads/content/${req.file.filename}`;
    const publishedContentList = [];

    // Publish to every target screen
    for (const screenId of targetScreenIds) {
      const lastContent = await Content.findOne({ screenId }).sort({ displayOrder: -1 });
      const nextOrder = lastContent ? lastContent.displayOrder + 1 : 1;

      const newContent = await Content.create({
        screenId,
        title: title || req.file.originalname,
        mediaType,
        fileUrl,
        displayOrder: nextOrder,
        imageDuration: imageDuration ? Number(imageDuration) : 10,
        status: status || 'active',
      });

      publishedContentList.push(newContent);
    }

    res.status(201).json({
      success: true,
      message: `Bulk published content successfully to ${targetScreenIds.length} screen(s)`,
      publishedCount: publishedContentList.length,
      targetScreenIds,
      data: publishedContentList,
    });
  } catch (error) {
    next(error);
  }
};
