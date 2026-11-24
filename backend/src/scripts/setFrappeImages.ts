import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function setFrappeImages() {
  const sourceImage = path.resolve(
    'C:/Users/SJ/.gemini/antigravity/brain/722dee71-acef-4c84-81a5-1714bb03ebba/.user_uploaded/media_1795513340865_942b7fb2.jpg'
  );

  if (!fs.existsSync(sourceImage)) {
    throw new Error(`Source image not found: ${sourceImage}`);
  }

  const uploadDir = path.resolve(process.cwd(), 'backend/uploads/products');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  // Exact multer naming convention: prod-<timestamp>-<randomHex>.jpg
  const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const targetFilename = `prod-${uniqueSuffix}.jpg`;
  const targetPath = path.join(uploadDir, targetFilename);

  // Copy image file into backend uploads directory
  fs.copyFileSync(sourceImage, targetPath);
  console.log(`Copied Frappe image to: ${targetPath}`);

  const publicImageUrl = `/uploads/products/${targetFilename}`;

  // Find Frappes category
  const frappeCategory = await prisma.category.findFirst({
    where: {
      name: {
        contains: 'Frappe',
        mode: 'insensitive',
      },
    },
    include: {
      products: true,
    },
  });

  if (!frappeCategory) {
    throw new Error('Frappes category not found in database');
  }

  let updatedCount = 0;
  for (const prod of frappeCategory.products) {
    await prisma.product.update({
      where: { id: prod.id },
      data: { imageUrl: publicImageUrl },
    });
    updatedCount++;
    console.log(`Updated [${frappeCategory.name}] ${prod.name} -> ${publicImageUrl}`);
  }

  console.log(`\nSuccessfully updated all ${updatedCount} Frappe products with the new image!`);
}

setFrappeImages()
  .catch((err) => {
    console.error('Error setting frappe images:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

