import mongoose from 'mongoose';
import dotenv from 'dotenv';
import connectDB from './config/db.js';

import User from './models/User.js';
import Category from './models/Category.js';
import Organization from './models/Organization.js';
import Branch from './models/Branch.js';
import Zone from './models/Zone.js';
import Screen from './models/Screen.js';
import Content from './models/Content.js';
import ScreenContent from './models/ScreenContent.js';

dotenv.config();

const seedData = async () => {
  try {
    await connectDB();

    console.log('Clearing existing data...');
    await User.deleteMany();
    await Category.deleteMany();
    await Organization.deleteMany();
    await Branch.deleteMany();
    await Zone.deleteMany();
    await Screen.deleteMany();
    await Content.deleteMany();
    await ScreenContent.deleteMany();

    console.log('Creating Super Admin user...');
    const adminUser = await User.create({
      name: 'Super Admin',
      email: 'admin@digitalboard.com',
      password: 'admin123',
      role: 'SUPER_ADMIN',
    });
    console.log(`Created Super Admin: ${adminUser.email}`);

    console.log('Creating Categories...');
    const categories = await Category.create([
      { name: 'Mart', description: 'Retail and Supermarkets', icon: 'shopping-cart' },
      { name: 'School', description: 'Educational Institutions', icon: 'book' },
      { name: 'Hospital', description: 'Healthcare Centers', icon: 'activity' },
      { name: 'Shopping Mall', description: 'Commercial Complexes', icon: 'grid' },
      { name: 'Bank', description: 'Financial Institutions', icon: 'dollar-sign' },
    ]);

    const martCategory = categories.find((c) => c.name === 'Mart');

    console.log('Creating Organization...');
    const dmart = await Organization.create({
      categoryId: martCategory._id,
      name: 'D-Mart',
      description: 'D-Mart Hypermarket Chain',
    });

    console.log('Creating Branches...');
    const branches = await Branch.create([
      { organizationId: dmart._id, branchName: 'LB Nagar', city: 'Hyderabad', state: 'Telangana' },
      { organizationId: dmart._id, branchName: 'Vanasthalipuram', city: 'Hyderabad', state: 'Telangana' },
      { organizationId: dmart._id, branchName: 'Gachibowli', city: 'Hyderabad', state: 'Telangana' },
    ]);

    console.log('Creating Zones and Screens...');
    const createdScreens = [];
    for (const branch of branches) {
      const inZone = await Zone.create({
        branchId: branch._id,
        name: 'IN',
        description: 'Entrance Zone',
      });

      const outZone = await Zone.create({
        branchId: branch._id,
        name: 'OUT',
        description: 'Exit Zone',
      });

      const screens = await Screen.create([
        {
          zoneId: inZone._id,
          screenName: `${branch.branchName} IN Screen 1`,
          deviceId: `DEV-${branch.branchName.substring(0, 3).toUpperCase()}-IN-1`,
          resolution: '1920x1080',
          orientation: 'landscape',
        },
        {
          zoneId: inZone._id,
          screenName: `${branch.branchName} IN Screen 2`,
          deviceId: `DEV-${branch.branchName.substring(0, 3).toUpperCase()}-IN-2`,
          resolution: '1920x1080',
          orientation: 'landscape',
        },
        {
          zoneId: outZone._id,
          screenName: `${branch.branchName} OUT Screen 1`,
          deviceId: `DEV-${branch.branchName.substring(0, 3).toUpperCase()}-OUT-1`,
          resolution: '1920x1080',
          orientation: 'landscape',
        },
      ]);

      createdScreens.push(...screens);
    }

    console.log('Creating Content Library Items...');
    const contents = await Content.create([
      {
        organizationId: dmart._id,
        title: 'Summer Sale Banner',
        mediaType: 'image',
        fileUrl: '/uploads/content/summer_sale.jpg',
        imageDuration: 15,
        status: 'active',
        createdBy: adminUser._id,
      },
      {
        organizationId: dmart._id,
        title: 'Weekly Discounts Promo Video',
        mediaType: 'video',
        fileUrl: '/uploads/content/discounts.mp4',
        imageDuration: 30,
        status: 'active',
        createdBy: adminUser._id,
      },
    ]);

    console.log('Creating ScreenContent Mappings...');
    if (createdScreens.length > 0 && contents.length > 0) {
      await ScreenContent.create([
        {
          screenId: createdScreens[0]._id,
          contentId: contents[0]._id,
          displayOrder: 1,
          publishStatus: 'published',
          publishedAt: new Date(),
        },
        {
          screenId: createdScreens[0]._id,
          contentId: contents[1]._id,
          displayOrder: 2,
          publishStatus: 'published',
          publishedAt: new Date(),
        },
      ]);
    }

    console.log('Seeding completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error(`Seeding failed: ${error.message}`);
    process.exit(1);
  }
};

seedData();
