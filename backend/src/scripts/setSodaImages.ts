import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function setSodaImages() {
  const sourceImage = path.resolve(
    'C:/Users/SJ/.gemini/antigravity/brain/722dee71-acef-4c84-81a5-1714bb03ebba/.user_uploaded/media_1795514552166_088c2019.jpg'
  );

  if (!fs.existsSync(sourceImage)) {
    throw new Error(`Source image not found: ${sourceImage}`);
  }

  const uploadDir = path.resolve(process.cwd(), 'backend/uploads/products');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const targetFilename = `prod-${uniqueSuffix}.jpg`;
  const targetPath = path.join(uploadDir, targetFilename);

  fs.copyFileSync(sourceImage, targetPath);
  console.log(`Copied Soda image to: ${targetPath}`);

  const publicImageUrl = `/uploads/products/${targetFilename}`;

  // Find exact 'Soda' category (not 'Mocktail Soda')
  const category = await prisma.category.findFirst({
    where: {
      name: 'Soda',
    },
    include: {
      products: true,
    },
  });

  if (!category) {
    throw new Error('Soda category not found in database');
  }

  let updatedCount = 0;
  for (const prod of category.products) {
    await prisma.product.update({
      where: { id: prod.id },
      data: { imageUrl: publicImageUrl },
    });
    updatedCount++;
    console.log(`Updated [${category.name}] ${prod.name} -> ${publicImageUrl}`);
  }

  console.log(`\nSuccessfully updated all ${updatedCount} Soda products with the new image!`);
}

setSodaImages()
  .catch((err) => {
    console.error('Error setting soda images:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

