import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function setCoffeeImages() {
  const sourceImage = path.resolve(
    'C:/Users/SJ/.gemini/antigravity/brain/722dee71-acef-4c84-81a5-1714bb03ebba/.user_uploaded/media_1795468695720_a1b59d3f.jpg'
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

  // Copy the image file into backend uploads exactly as if uploaded via API
  fs.copyFileSync(sourceImage, targetPath);
  console.log(`Copied image to: ${targetPath}`);

  const publicImageUrl = `/uploads/products/${targetFilename}`;

  // Find Hot Coffee and Iced Coffee categories
  const coffeeCategories = await prisma.category.findMany({
    where: {
      name: {
        in: ['Hot Coffee', 'Iced Coffee'],
      },
    },
    include: {
      products: true,
    },
  });

  let updatedCount = 0;
  for (const cat of coffeeCategories) {
    for (const prod of cat.products) {
      await prisma.product.update({
        where: { id: prod.id },
        data: { imageUrl: publicImageUrl },
      });
      updatedCount++;
      console.log(`Updated [${cat.name}] ${prod.name} -> ${publicImageUrl}`);
    }
  }

  console.log(`\nSuccessfully updated ${updatedCount} coffee products with the new image!`);
}

setCoffeeImages()
  .catch((err) => {
    console.error('Error setting coffee images:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

