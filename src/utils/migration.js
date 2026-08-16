import mongoose from 'mongoose';
import dotenv from 'dotenv';
import connectDB from '../config/db.js';
import Content from '../models/Content.js';
import ScreenContent from '../models/ScreenContent.js';
import Screen from '../models/Screen.js';
import Zone from '../models/Zone.js';
import Branch from '../models/Branch.js';
import Organization from '../models/Organization.js';

dotenv.config();

export const migrateLegacyContent = async () => {
  try {
    await connectDB();
    console.log('Starting legacy Content migration to Enterprise Content Library...');

    // Find legacy Content items with screenId
    const legacyContents = await Content.find({ screenId: { $exists: true, $ne: null } });
    console.log(`Found ${legacyContents.length} legacy screen-bound Content item(s).`);

    let migratedCount = 0;
    let mappingsCreated = 0;

    for (const legacyContent of legacyContents) {
      const screenId = legacyContent.screenId;
      const displayOrder = legacyContent.displayOrder || 1;

      let organizationId = legacyContent.organizationId;

      // If organizationId is missing, resolve via screen -> zone -> branch -> organization
      if (!organizationId && screenId) {
        const screen = await Screen.findById(screenId).populate({
          path: 'zoneId',
          populate: { path: 'branchId' },
        });

        if (screen && screen.zoneId && screen.zoneId.branchId) {
          organizationId = screen.zoneId.branchId.organizationId;
        }
      }

      // If still missing, pick first organization in DB as fallback
      if (!organizationId) {
        const defaultOrg = await Organization.findOne();
        if (defaultOrg) organizationId = defaultOrg._id;
      }

      // Remove legacy fields screenId and displayOrder, set organizationId
      await Content.updateOne(
        { _id: legacyContent._id },
        {
          $set: { organizationId },
          $unset: { screenId: '', displayOrder: '' },
        }
      );

      // Create ScreenContent mapping if screenId exists
      if (screenId) {
        const existingMapping = await ScreenContent.findOne({
          screenId,
          contentId: legacyContent._id,
        });

        if (!existingMapping) {
          await ScreenContent.create({
            screenId,
            contentId: legacyContent._id,
            displayOrder,
            publishStatus: 'published',
            publishedAt: legacyContent.createdAt || new Date(),
            status: legacyContent.status === 'disabled' ? 'inactive' : 'active',
          });
          mappingsCreated++;
        }
      }

      migratedCount++;
    }

    console.log(`Migration completed: ${migratedCount} Content item(s) migrated, ${mappingsCreated} ScreenContent mapping(s) created.`);
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
};

if (process.argv[1] && process.argv[1].endsWith('migration.js')) {
  migrateLegacyContent();
}
