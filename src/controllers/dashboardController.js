import Category from '../models/Category.js';
import Organization from '../models/Organization.js';
import Branch from '../models/Branch.js';
import Screen from '../models/Screen.js';
import Content from '../models/Content.js';

// @desc    Get dashboard metrics & stats
// @route   GET /api/dashboard/stats
// @access  Public / Private
export const getDashboardStats = async (req, res, next) => {
  try {
    const [
      totalCategories,
      totalOrganizations,
      totalBranches,
      totalScreens,
      onlineScreens,
      offlineScreens,
      totalImages,
      totalVideos,
    ] = await Promise.all([
      Category.countDocuments(),
      Organization.countDocuments(),
      Branch.countDocuments(),
      Screen.countDocuments(),
      Screen.countDocuments({ isOnline: true }),
      Screen.countDocuments({ isOnline: false }),
      Content.countDocuments({ mediaType: 'image' }),
      Content.countDocuments({ mediaType: 'video' }),
    ]);

    res.json({
      success: true,
      data: {
        totalCategories,
        totalOrganizations,
        totalBranches,
        totalScreens,
        onlineScreens,
        offlineScreens,
        totalImages,
        totalVideos,
      },
    });
  } catch (error) {
    next(error);
  }
};
