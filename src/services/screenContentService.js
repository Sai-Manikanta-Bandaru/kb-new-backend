import mongoose from 'mongoose';
import Screen from '../models/Screen.js';
import Zone from '../models/Zone.js';
import Branch from '../models/Branch.js';
import ScreenContent from '../models/ScreenContent.js';
import Content from '../models/Content.js';

/**
 * Resolves target screen IDs hierarchically based on screenIds, zoneIds/zones, branchIds, or organizationId
 * 
 * Case 1: screenIds is provided and non-empty
 * -> Use ONLY the provided screenIds.
 * -> (Optional) Validate that screens belong to specified branchIds / zones if provided.
 * 
 * Case 2: screenIds is NOT provided
 * -> Find screens belonging to selected Branches -> selected Zones (by zoneId or zone name like "IN", "OUT")
 */
export const resolveTargetScreenIds = async ({
  screenIds = [],
  zoneIds = [],
  zones = [],
  branchIds = [],
  organizationId = null,
}) => {
  const normalizedScreenIds = (Array.isArray(screenIds) ? screenIds : [screenIds]).filter(Boolean);
  const normalizedZoneIds = (Array.isArray(zoneIds) ? zoneIds : [zoneIds]).filter(Boolean);
  const normalizedZones = (Array.isArray(zones) ? zones : [zones]).filter(Boolean);
  const normalizedBranchIds = (Array.isArray(branchIds) ? branchIds : [branchIds]).filter(Boolean);

  // Combine zoneIds and zones array, separating ObjectIds from zone names ("IN", "OUT")
  const allZoneInputs = [...normalizedZoneIds, ...normalizedZones];
  const objectIdZoneIds = [];
  const nameZoneNames = [];

  allZoneInputs.forEach((item) => {
    if (mongoose.Types.ObjectId.isValid(item) && String(new mongoose.Types.ObjectId(item)) === String(item)) {
      objectIdZoneIds.push(item);
    } else {
      nameZoneNames.push(item);
    }
  });

  // Helper to resolve screens based on hierarchy (Organization -> Branches -> Zones -> Screens)
  const resolveScopedScreens = async () => {
    let targetZoneIds = [];

    // If branchIds are provided
    if (normalizedBranchIds.length > 0) {
      const zoneFilter = { branchId: { $in: normalizedBranchIds } };

      // If zone names or ObjectIds were also specified
      if (objectIdZoneIds.length > 0 || nameZoneNames.length > 0) {
        const zoneOrConditions = [];
        if (objectIdZoneIds.length > 0) zoneOrConditions.push({ _id: { $in: objectIdZoneIds } });
        if (nameZoneNames.length > 0) zoneOrConditions.push({ name: { $in: nameZoneNames } });
        zoneFilter.$or = zoneOrConditions;
      }

      const matchingZones = await Zone.find(zoneFilter).select('_id');
      targetZoneIds = matchingZones.map((z) => z._id);
    } else if (objectIdZoneIds.length > 0 || nameZoneNames.length > 0) {
      // BranchIds not provided, but zoneIds or zone names provided
      const zoneFilter = {};
      const zoneOrConditions = [];
      if (objectIdZoneIds.length > 0) zoneOrConditions.push({ _id: { $in: objectIdZoneIds } });
      if (nameZoneNames.length > 0) zoneOrConditions.push({ name: { $in: nameZoneNames } });
      zoneFilter.$or = zoneOrConditions;

      const matchingZones = await Zone.find(zoneFilter).select('_id');
      targetZoneIds = matchingZones.map((z) => z._id);
    } else if (organizationId) {
      // Organization ID provided without branchIds/zones
      const branches = await Branch.find({ organizationId }).select('_id');
      const branchIdsFromOrg = branches.map((b) => b._id);
      if (branchIdsFromOrg.length > 0) {
        const matchingZones = await Zone.find({ branchId: { $in: branchIdsFromOrg } }).select('_id');
        targetZoneIds = matchingZones.map((z) => z._id);
      }
    } else {
      // No scope provided
      return [];
    }

    if (targetZoneIds.length === 0) return [];

    const screens = await Screen.find({ zoneId: { $in: targetZoneIds } }).select('_id');
    return screens.map((s) => s._id.toString());
  };

  // Case 1: screenIds is provided (and non-empty)
  if (normalizedScreenIds.length > 0) {
    let candidateScreenIds = normalizedScreenIds.map((id) => id.toString());

    // Optional validation: if branchIds, zones, or organizationId are also specified, validate membership
    if (normalizedBranchIds.length > 0 || allZoneInputs.length > 0 || organizationId) {
      const scopedScreenIds = await resolveScopedScreens();
      if (scopedScreenIds.length > 0) {
        candidateScreenIds = candidateScreenIds.filter((id) => scopedScreenIds.includes(id));
      }
    }

    return Array.from(new Set(candidateScreenIds));
  }

  // Case 2: screenIds is NOT provided -> resolve matching screens from hierarchy
  const scopedScreenIds = await resolveScopedScreens();
  return Array.from(new Set(scopedScreenIds));
};

/**
 * Bulk publishes content items to target screens without content record/file duplication
 */
export const bulkPublishContentService = async ({
  contentIds = [],
  screenIds = [],
  zoneIds = [],
  zones = [],
  branchIds = [],
  organizationId = null,
  publishStatus = 'published',
  status = 'active',
}) => {
  const normalizedContentIds = Array.isArray(contentIds) ? contentIds : [contentIds];
  if (normalizedContentIds.length === 0) {
    throw new Error('At least one contentId is required for publishing');
  }

  // Validate that contents exist
  const existingContents = await Content.find({ _id: { $in: normalizedContentIds } });
  if (existingContents.length === 0) {
    throw new Error('No valid content found with provided contentIds');
  }

  const targetScreenIds = await resolveTargetScreenIds({
    screenIds,
    zoneIds,
    zones,
    branchIds,
    organizationId,
  });

  if (targetScreenIds.length === 0) {
    throw new Error('No target screens found for the specified scope');
  }

  let publishedMappingsCount = 0;
  const publishedAt = publishStatus === 'published' ? new Date() : null;

  for (const screenId of targetScreenIds) {
    // Determine current max displayOrder for this screen
    const maxOrderMapping = await ScreenContent.findOne({ screenId })
      .sort({ displayOrder: -1 })
      .select('displayOrder');
    let nextDisplayOrder = maxOrderMapping && maxOrderMapping.displayOrder ? maxOrderMapping.displayOrder + 1 : 1;

    for (const contentId of normalizedContentIds) {
      const existingMapping = await ScreenContent.findOne({ screenId, contentId });

      if (existingMapping) {
        existingMapping.publishStatus = publishStatus;
        existingMapping.publishedAt = publishedAt;
        existingMapping.status = status;
        await existingMapping.save();
      } else {
        await ScreenContent.create({
          screenId,
          contentId,
          displayOrder: nextDisplayOrder++,
          publishStatus,
          publishedAt,
          status,
        });
      }
      publishedMappingsCount++;
    }
  }

  return {
    targetScreensCount: targetScreenIds.length,
    publishedMappingsCount,
    targetScreenIds,
    contentIds: normalizedContentIds,
  };
};

export const bulkPublish = bulkPublishContentService;
