import Content from '../models/Content.js';
import ScreenContent from '../models/ScreenContent.js';
import Organization from '../models/Organization.js';
import fs from 'fs';
import path from 'path';

// Helper to determine media type from mimetype or file extension
const getMediaTypeFromFile = (file) => {
  const mime = file.mimetype || '';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  const ext = path.extname(file.originalname).toLowerCase();
  if (['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'].includes(ext)) return 'image';
  return 'video';
};

// @desc    Get all contents from Content Library
// @route   GET /api/contents
// @access  Public / Private
export const getContents = async (req, res, next) => {
  try {
    const { organizationId, mediaType, status, search } = req.query;
    const filter = {};

    if (organizationId) filter.organizationId = organizationId;
    if (mediaType) filter.mediaType = mediaType;
    if (status) filter.status = status;
    if (search) filter.title = { $regex: search, $options: 'i' };

    const contents = await Content.find(filter)
      .populate('organizationId', 'name logo categoryId')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: contents.length,
      data: contents,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single content item by ID
// @route   GET /api/contents/:id
// @access  Public / Private
export const getContentById = async (req, res, next) => {
  try {
    const content = await Content.findById(req.params.id)
      .populate('organizationId', 'name logo categoryId')
      .populate('createdBy', 'name email');

    if (!content) {
      return res.status(404).json({ success: false, message: 'Content not found' });
    }

    res.json({ success: true, data: content });
  } catch (error) {
    next(error);
  }
};

// @desc    Upload & Create content item in Content Library (does NOT publish automatically)
// @route   POST /api/contents
// @access  Private/Admin
export const createContent = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Media file is required' });
    }

    const { organizationId, title, imageDuration, thumbnail, status } = req.body;

    if (!organizationId) {
      return res.status(400).json({ success: false, message: 'organizationId is required' });
    }

    const organization = await Organization.findById(organizationId);
    if (!organization) {
      return res.status(404).json({ success: false, message: 'Organization not found' });
    }

    const mediaType = getMediaTypeFromFile(req.file);
    const fileUrl = `/uploads/content/${req.file.filename}`;

    const content = await Content.create({
      organizationId,
      title: title || req.file.originalname,
      mediaType,
      fileUrl,
      imageDuration: imageDuration ? Number(imageDuration) : 10,
      thumbnail: thumbnail || '',
      status: status || 'active',
      createdBy: req.user ? req.user._id : null,
    });

    const populatedContent = await content.populate('organizationId', 'name logo');

    res.status(201).json({
      success: true,
      message: 'Content successfully uploaded to Content Library',
      data: populatedContent,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update content details or replace media file
// @route   PUT /api/contents/:id
// @access  Private/Admin
export const updateContent = async (req, res, next) => {
  try {
    const { title, imageDuration, thumbnail, status } = req.body;

    let content = await Content.findById(req.params.id);
    if (!content) {
      return res.status(404).json({ success: false, message: 'Content not found' });
    }

    // If new media file is uploaded, replace existing file
    if (req.file) {
      const oldFileUrl = content.fileUrl;

      const mediaType = getMediaTypeFromFile(req.file);
      content.mediaType = mediaType;
      content.fileUrl = `/uploads/content/${req.file.filename}`;

      // Check if old physical file is referenced by any other content before deleting
      if (oldFileUrl) {
        const otherReferences = await Content.countDocuments({
          fileUrl: oldFileUrl,
          _id: { $ne: content._id },
        });

        if (otherReferences === 0) {
          const oldFilePath = path.join(process.cwd(), oldFileUrl);
          if (fs.existsSync(oldFilePath)) {
            fs.unlinkSync(oldFilePath);
          }
        }
      }
    }

    if (title !== undefined) content.title = title;
    if (imageDuration !== undefined) content.imageDuration = Number(imageDuration);
    if (thumbnail !== undefined) content.thumbnail = thumbnail;
    if (status !== undefined) content.status = status;

    await content.save();

    const populatedContent = await content.populate('organizationId', 'name logo');

    res.json({
      success: true,
      message: 'Content updated successfully (changes auto-reflect on all assigned screens)',
      data: populatedContent,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete content item from Content Library (cleanly removes ScreenContent mappings)
// @route   DELETE /api/contents/:id
// @access  Private/Admin
export const deleteContent = async (req, res, next) => {
  try {
    const content = await Content.findById(req.params.id);
    if (!content) {
      return res.status(404).json({ success: false, message: 'Content not found' });
    }

    // Remove all associated ScreenContent mappings to prevent orphan records
    const deletedMappings = await ScreenContent.deleteMany({ contentId: content._id });

    // Remove file from disk if not referenced by any other Content record
    if (content.fileUrl) {
      const otherReferences = await Content.countDocuments({
        fileUrl: content.fileUrl,
        _id: { $ne: content._id },
      });

      if (otherReferences === 0) {
        const filePath = path.join(process.cwd(), content.fileUrl);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
    }

    await content.deleteOne();

    res.json({
      success: true,
      message: `Content and ${deletedMappings.deletedCount} associated screen mapping(s) removed successfully`,
    });
  } catch (error) {
    next(error);
  }
};
