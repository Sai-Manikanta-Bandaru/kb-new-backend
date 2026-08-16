import ScreenContent from '../models/ScreenContent.js';
import Screen from '../models/Screen.js';
import Content from '../models/Content.js';
import { bulkPublishContentService } from '../services/screenContentService.js';

// @desc    Publish Content to Screen(s) / Zone(s) / Branch(es) / Organization (Bulk Publishing)
// @route   POST /api/screen-contents/publish (Also aliased as POST /api/contents/bulk-publish)
// @access  Private/Admin
export const publishContent = async (req, res, next) => {
  try {
    let {
      contentIds,
      contentId,
      screenIds,
      screenId,
      zoneIds,
      zones,
      branchIds,
      organizationId,
      publishStatus,
      status,
    } = req.body;

    // Parse JSON strings if passed via FormData
    if (typeof contentIds === 'string') {
      try { contentIds = JSON.parse(contentIds); } catch (e) { contentIds = contentIds.split(','); }
    }
    if (typeof screenIds === 'string') {
      try { screenIds = JSON.parse(screenIds); } catch (e) { screenIds = screenIds.split(','); }
    }
    if (typeof zoneIds === 'string') {
      try { zoneIds = JSON.parse(zoneIds); } catch (e) { zoneIds = zoneIds.split(','); }
    }
    if (typeof zones === 'string') {
      try { zones = JSON.parse(zones); } catch (e) { zones = zones.split(','); }
    }
    if (typeof branchIds === 'string') {
      try { branchIds = JSON.parse(branchIds); } catch (e) { branchIds = branchIds.split(','); }
    }

    // Merge single inputs into array equivalents
    const finalContentIds = contentIds || (contentId ? [contentId] : []);
    const finalScreenIds = screenIds || (screenId ? [screenId] : []);
    const finalZoneIds = zoneIds || [];

    const publishResult = await bulkPublishContentService({
      contentIds: finalContentIds,
      screenIds: finalScreenIds,
      zoneIds: finalZoneIds,
      zones: zones || [],
      branchIds,
      organizationId,
      publishStatus: publishStatus || 'published',
      status: status || 'active',
    });

    res.status(200).json({
      success: true,
      message: `Published content successfully to ${publishResult.targetScreensCount} screen(s)`,
      data: publishResult,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Playback Queue for a specific Screen (Digital Signage Player API)
// @route   GET /api/screens/:screenId/content
// @access  Public / Private
export const getScreenPlaybackContent = async (req, res, next) => {
  try {
    const { screenId } = req.params;

    const screen = await Screen.findById(screenId);
    if (!screen) {
      return res.status(404).json({ success: false, message: 'Screen not found' });
    }

    // Fetch active & published ScreenContent entries for this screen sorted by displayOrder ASC
    const screenContents = await ScreenContent.find({
      screenId,
      status: 'active',
      publishStatus: 'published',
    })
      .sort({ displayOrder: 1, createdAt: 1 })
      .populate({
        path: 'screenId',
        select: 'screenName deviceId resolution orientation status',
      })
      .populate({
        path: 'contentId',
        select: 'title mediaType fileUrl imageDuration thumbnail status organizationId',
      });

    // Filter out entries where underlying Content is inactive or deleted
    const validPlaylist = screenContents.filter(
      (item) => item.contentId && item.contentId.status === 'active'
    );

    // Format response payload per Enterprise Digital Signage Player API standards
    const formattedData = validPlaylist.map((item) => ({
      _id: item._id,
      screenId: item.screenId ? item.screenId._id : null,
      screenName: item.screenId ? item.screenId.screenName : '',
      contentId: item.contentId ? item.contentId._id : null,
      contentTitle: item.contentId ? item.contentId.title : '',
      mediaType: item.contentId ? item.contentId.mediaType : '',
      fileUrl: item.contentId ? item.contentId.fileUrl : '',
      imageDuration: item.contentId ? item.contentId.imageDuration : 10,
      thumbnail: item.contentId ? item.contentId.thumbnail : '',
      displayOrder: item.displayOrder,
      publishStatus: item.publishStatus,
      status: item.status,
      publishedAt: item.publishedAt,
    }));

    res.json({
      success: true,
      count: formattedData.length,
      screen: {
        _id: screen._id,
        screenName: screen.screenName,
        deviceId: screen.deviceId,
      },
      data: formattedData,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reorder Screen Content items for a screen
// @route   PUT /api/screens/:screenId/reorder (Also POST /api/contents/reorder)
// @access  Private/Admin
export const reorderScreenPlayback = async (req, res, next) => {
  try {
    const { screenId } = req.params;
    const { items } = req.body; // Array of { screenContentId OR contentId, displayOrder }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'items array is required' });
    }

    const updatePromises = items.map(async (item) => {
      if (item.screenContentId) {
        return ScreenContent.findByIdAndUpdate(
          item.screenContentId,
          { displayOrder: Number(item.displayOrder) },
          { new: true }
        );
      } else if (item.contentId && screenId) {
        return ScreenContent.findOneAndUpdate(
          { screenId, contentId: item.contentId },
          { displayOrder: Number(item.displayOrder) },
          { new: true }
        );
      }
    });

    await Promise.all(updatePromises);

    res.json({
      success: true,
      message: 'Screen playback order updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Unpublish or remove ScreenContent mapping (Content stays in Content Library)
// @route   POST /api/screen-contents/:id/unpublish or DELETE /api/screen-contents/:id
// @access  Private/Admin
export const unpublishContent = async (req, res, next) => {
  try {
    const { id } = req.params;

    const screenContent = await ScreenContent.findById(id);
    if (!screenContent) {
      return res.status(404).json({ success: false, message: 'ScreenContent mapping not found' });
    }

    await screenContent.deleteOne();

    res.json({
      success: true,
      message: 'Content unpublished from screen (remains intact in Content Library)',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    List all ScreenContent mappings (with filters for draft, published, screenId, contentId)
// @route   GET /api/screen-contents
// @access  Public / Private
export const getScreenContents = async (req, res, next) => {
  try {
    const { screenId, contentId, publishStatus, status } = req.query;
    const filter = {};

    if (screenId) filter.screenId = screenId;
    if (contentId) filter.contentId = contentId;
    if (publishStatus) filter.publishStatus = publishStatus;
    if (status) filter.status = status;

    const mappings = await ScreenContent.find(filter)
      .populate('screenId', 'screenName deviceId zoneId')
      .populate('contentId', 'title mediaType fileUrl imageDuration status organizationId')
      .sort({ screenId: 1, displayOrder: 1 });

    res.json({
      success: true,
      count: mappings.length,
      data: mappings,
    });
  } catch (error) {
    next(error);
  }
};
