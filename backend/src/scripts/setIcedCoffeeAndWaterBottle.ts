import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL,
    },
  },
});

async function setIcedCoffeeAndWater() {
  const uploadDir = path.resolve(process.cwd(), 'backend/uploads/products');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  // 1. Iced Coffee Image
  const icedCoffeeSource = path.resolve(
    'C:/Users/SJ/.gemini/antigravity/brain/722dee71-acef-4c84-81a5-1714bb03ebba/.user_uploaded/media_1795514728300_03079d99.jpg'
  );
  if (!fs.existsSync(icedCoffeeSource)) throw new Error('Iced coffee source image not found');
  const icedCoffeeFilename = `prod-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.jpg`;
  fs.copyFileSync(icedCoffeeSource, path.join(uploadDir, icedCoffeeFilename));
  const icedCoffeeUrl = `/uploads/products/${icedCoffeeFilename}`;
  console.log(`Saved Iced Coffee image to: ${icedCoffeeUrl}`);

  // 2. Water Bottle Image
  const waterSource = path.resolve(
    'C:/Users/SJ/.gemini/antigravity/brain/722dee71-acef-4c84-81a5-1714bb03ebba/.user_uploaded/media_1795514735275_efc1f70d.jpg'
  );
  if (!fs.existsSync(waterSource)) throw new Error('Water bottle source image not found');
  const waterFilename = `prod-${Date.now() + 10}-${crypto.randomBytes(6).toString('hex')}.jpg`;
  fs.copyFileSync(waterSource, path.join(uploadDir, waterFilename));
  const waterUrl = `/uploads/products/${waterFilename}`;
  console.log(`Saved Water Bottle image to: ${waterUrl}`);

  // Update Iced Coffee category products
  const icedCat = await prisma.category.findFirst({
    where: { name: 'Iced Coffee' },
    include: { products: true },
  });

  if (icedCat) {
    for (const prod of icedCat.products) {
      await prisma.product.update({
        where: { id: prod.id },
        data: { imageUrl: icedCoffeeUrl },
      });
      console.log(`Updated [Iced Coffee] ${prod.name} -> ${icedCoffeeUrl}`);
    }
  }

  // Update Water Bottle product
  const waterProduct = await prisma.product.findFirst({
    where: {
      name: {
        contains: 'Water',
        mode: 'insensitive',
      },
    },
  });

  if (waterProduct) {
    await prisma.product.update({
      where: { id: waterProduct.id },
      data: { imageUrl: waterUrl },
    });
    console.log(`Updated [Water Bottle] ${waterProduct.name} -> ${waterUrl}`);
  }

  console.log('\nSuccessfully updated Iced Coffee and Water Bottle images!');
}

setIcedCoffeeAndWater()
  .catch((err) => {
    console.error('Error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
