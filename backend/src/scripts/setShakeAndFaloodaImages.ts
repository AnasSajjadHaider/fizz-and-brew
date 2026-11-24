import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function setShakeAndFalooda() {
  const uploadDir = path.resolve(process.cwd(), 'backend/uploads/products');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  // 1. Ice Cream Shake Image
  const shakeSource = path.resolve(
    'C:/Users/SJ/.gemini/antigravity/brain/722dee71-acef-4c84-81a5-1714bb03ebba/.user_uploaded/media_1795514183055_e112af19.jpg'
  );
  if (!fs.existsSync(shakeSource)) throw new Error('Shake source image not found');
  const shakeFilename = `prod-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.jpg`;
  fs.copyFileSync(shakeSource, path.join(uploadDir, shakeFilename));
  const shakeUrl = `/uploads/products/${shakeFilename}`;
  console.log(`Saved Shake image to ${shakeUrl}`);

  // 2. Falooda Image
  const faloodaSource = path.resolve(
    'C:/Users/SJ/.gemini/antigravity/brain/722dee71-acef-4c84-81a5-1714bb03ebba/.user_uploaded/media_1795514196911_816dbfef.jpg'
  );
  if (!fs.existsSync(faloodaSource)) throw new Error('Falooda source image not found');
  const faloodaFilename = `prod-${Date.now() + 10}-${crypto.randomBytes(6).toString('hex')}.jpg`;
  fs.copyFileSync(faloodaSource, path.join(uploadDir, faloodaFilename));
  const faloodaUrl = `/uploads/products/${faloodaFilename}`;
  console.log(`Saved Falooda image to ${faloodaUrl}`);

  // Update Ice Cream Shakes
  const shakeCategory = await prisma.category.findFirst({
    where: {
      name: {
        contains: 'Shake',
        mode: 'insensitive',
      },
    },
    include: { products: true },
  });

  if (shakeCategory) {
    for (const prod of shakeCategory.products) {
      await prisma.product.update({
        where: { id: prod.id },
        data: { imageUrl: shakeUrl },
      });
      console.log(`Updated [Ice Cream Shakes] ${prod.name} -> ${shakeUrl}`);
    }
  }

  // Update Falooda
  const faloodaCategory = await prisma.category.findFirst({
    where: {
      name: {
        contains: 'Falooda',
        mode: 'insensitive',
      },
    },
    include: { products: true },
  });

  if (faloodaCategory) {
    for (const prod of faloodaCategory.products) {
      await prisma.product.update({
        where: { id: prod.id },
        data: { imageUrl: faloodaUrl },
      });
      console.log(`Updated [Falooda] ${prod.name} -> ${faloodaUrl}`);
    }
  }

  console.log('Successfully updated Ice Cream Shakes and Falooda images!');
}

setShakeAndFalooda()
  .catch((err) => {
    console.error('Error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
