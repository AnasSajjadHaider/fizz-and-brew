import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface VariantSeed {
  name: string;
  price: number;
}

interface ProductSeed {
  name: string;
  isKitchenItem?: boolean;
  variants: VariantSeed[];
}

interface CategorySeed {
  name: string;
  attachCoffeeAddons?: boolean;
  products: ProductSeed[];
}

const NEW_MENU: CategorySeed[] = [
  {
    name: 'Hot Coffee',
    attachCoffeeAddons: true,
    products: [
      { name: 'Espresso Shot', variants: [{ name: 'Regular', price: 330 }] },
      { name: 'Flat White', variants: [{ name: 'Regular', price: 620 }] },
      { name: 'Americano', variants: [{ name: 'Regular', price: 460 }, { name: 'Large', price: 610 }] },
      { name: 'Cappuccino', variants: [{ name: 'Regular', price: 590 }, { name: 'Large', price: 790 }] },
      { name: 'Cafe Latte', variants: [{ name: 'Regular', price: 590 }, { name: 'Large', price: 790 }] },
      { name: 'Spanish Latte', variants: [{ name: 'Regular', price: 620 }, { name: 'Large', price: 870 }] },
      { name: 'Caramel Latte', variants: [{ name: 'Regular', price: 620 }, { name: 'Large', price: 870 }] },
      { name: 'Caramel Macchiato Latte', variants: [{ name: 'Regular', price: 620 }, { name: 'Large', price: 870 }] },
      { name: 'Vanilla Latte', variants: [{ name: 'Regular', price: 620 }, { name: 'Large', price: 870 }] },
      { name: 'Hazelnut Latte', variants: [{ name: 'Regular', price: 620 }, { name: 'Large', price: 870 }] },
      { name: 'Tiramisu Latte', variants: [{ name: 'Regular', price: 620 }, { name: 'Large', price: 870 }] },
      { name: 'Mocha', variants: [{ name: 'Regular', price: 700 }, { name: 'Large', price: 910 }] },
      { name: 'Hot Chocolate', variants: [{ name: 'Regular', price: 580 }, { name: 'Large', price: 810 }] },
    ],
  },
  {
    name: 'Iced Coffee',
    attachCoffeeAddons: true,
    products: [
      { name: 'Iced Americano', variants: [{ name: 'Regular', price: 560 }, { name: 'Large', price: 730 }] },
      { name: 'Iced Latte', variants: [{ name: 'Regular', price: 690 }, { name: 'Large', price: 880 }] },
      { name: 'Iced Spanish Latte', variants: [{ name: 'Regular', price: 720 }, { name: 'Large', price: 910 }] },
      { name: 'Iced Caramel Latte', variants: [{ name: 'Regular', price: 720 }, { name: 'Large', price: 910 }] },
      { name: 'Iced Caramel Macchiato Latte', variants: [{ name: 'Regular', price: 720 }, { name: 'Large', price: 910 }] },
      { name: 'Iced Vanilla Latte', variants: [{ name: 'Regular', price: 720 }, { name: 'Large', price: 910 }] },
      { name: 'Iced Hazelnut Latte', variants: [{ name: 'Regular', price: 720 }, { name: 'Large', price: 910 }] },
      { name: 'Iced Tiramisu Latte', variants: [{ name: 'Regular', price: 720 }, { name: 'Large', price: 910 }] },
      { name: 'Iced Mocha', variants: [{ name: 'Regular', price: 810 }, { name: 'Large', price: 960 }] },
    ],
  },
  {
    name: 'Frappes',
    attachCoffeeAddons: true,
    products: [
      { name: 'Mocha Frappe', variants: [{ name: 'Regular', price: 845 }, { name: 'Large', price: 1045 }] },
      { name: 'Pistachio Frappe', variants: [{ name: 'Regular', price: 965 }] },
      { name: 'Oreo Frappe', variants: [{ name: 'Regular', price: 845 }, { name: 'Large', price: 1045 }] },
      { name: 'Caramel Frappe', variants: [{ name: 'Regular', price: 815 }, { name: 'Large', price: 1015 }] },
      { name: 'Vanilla Frappe', variants: [{ name: 'Regular', price: 815 }, { name: 'Large', price: 1015 }] },
      { name: 'Hazelnut Frappe', variants: [{ name: 'Regular', price: 815 }, { name: 'Large', price: 1015 }] },
      { name: 'Tiramisu Frappe', variants: [{ name: 'Regular', price: 815 }, { name: 'Large', price: 1015 }] },
    ],
  },
  {
    name: 'Fizz & Brew Special',
    attachCoffeeAddons: true,
    products: [
      { name: 'Affogato', variants: [{ name: 'Regular', price: 495 }, { name: 'Large', price: 515 }] },
      { name: 'Affogato Blended', variants: [{ name: 'Regular', price: 495 }, { name: 'Large', price: 865 }] },
      { name: 'Brownie Bliss Coffee Shake', variants: [{ name: 'Regular', price: 495 }, { name: 'Large', price: 850 }] },
      { name: 'Sweet & Salty Caramel Shake', variants: [{ name: 'Regular', price: 495 }, { name: 'Large', price: 850 }] },
    ],
  },
  {
    name: 'Iced Tea',
    products: [
      { name: 'Lemon Iced Tea', variants: [{ name: 'Regular', price: 395 }] },
      { name: 'Peach Iced Tea', variants: [{ name: 'Regular', price: 395 }] },
      { name: 'Raspberry Iced Tea', variants: [{ name: 'Regular', price: 395 }] },
    ],
  },
  {
    name: 'Ice Cream Shakes',
    products: [
      { name: 'KitKat Shake', variants: [{ name: 'Regular', price: 510 }] },
      { name: 'Oreo Shake', variants: [{ name: 'Regular', price: 510 }] },
      { name: 'Brownie Shake', variants: [{ name: 'Regular', price: 510 }] },
      { name: 'Chocolate Shake', variants: [{ name: 'Regular', price: 490 }] },
      { name: 'Cadbury Shake', variants: [{ name: 'Regular', price: 490 }] },
      { name: 'Vanilla Shake', variants: [{ name: 'Regular', price: 470 }] },
      { name: 'Caramel Shake', variants: [{ name: 'Regular', price: 470 }] },
      { name: 'Blueberry Shake', variants: [{ name: 'Regular', price: 470 }] },
      { name: 'Mango Shake', variants: [{ name: 'Regular', price: 470 }] },
      { name: 'Pista Shake', variants: [{ name: 'Regular', price: 470 }] },
      { name: 'Pineapple Shake', variants: [{ name: 'Regular', price: 470 }] },
    ],
  },
  {
    name: 'Soda',
    products: [
      { name: 'Lemon Soda', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Lychee Soda', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Blueberry Soda', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Strawberry Soda', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Pineapple Soda', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Peach Soda', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Apple Soda', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Red Another Soda', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Mango Soda', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Pakola Soda', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Guava Soda', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Orange Soda', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
    ],
  },
  {
    name: 'Mocktails',
    products: [
      { name: 'Black Currant', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Bubble T', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Arabian C', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Blue Ocean', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Sun Rise', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Sun Shine', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Sun Set', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Zeera Masala', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Lemon Ginger', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
      { name: 'Lemon Mint', variants: [{ name: 'Regular', price: 120 }, { name: 'Large', price: 140 }] },
    ],
  },
  {
    name: 'Ice Cream',
    products: [
      { name: 'Cadbury', variants: [{ name: 'Single Scoop', price: 140 }, { name: 'Double Scoop', price: 270 }] },
      { name: 'Vanilla', variants: [{ name: 'Single Scoop', price: 140 }, { name: 'Double Scoop', price: 270 }] },
      { name: 'Caramel', variants: [{ name: 'Single Scoop', price: 140 }, { name: 'Double Scoop', price: 270 }] },
      { name: 'Blueberry', variants: [{ name: 'Single Scoop', price: 140 }, { name: 'Double Scoop', price: 270 }] },
      { name: 'Pineapple', variants: [{ name: 'Single Scoop', price: 140 }, { name: 'Double Scoop', price: 270 }] },
      { name: 'Mango', variants: [{ name: 'Single Scoop', price: 140 }, { name: 'Double Scoop', price: 270 }] },
      { name: 'Pista', variants: [{ name: 'Single Scoop', price: 140 }, { name: 'Double Scoop', price: 270 }] },
      { name: 'Tutti Frutti', variants: [{ name: 'Single Scoop', price: 140 }, { name: 'Double Scoop', price: 270 }] },
    ],
  },
  {
    name: 'Gelato',
    products: [
      { name: 'Chocolate Chip', variants: [{ name: 'Single Scoop', price: 160 }, { name: 'Double Scoop', price: 300 }] },
      { name: 'Chocolate Brownie', variants: [{ name: 'Single Scoop', price: 160 }, { name: 'Double Scoop', price: 300 }] },
      { name: 'Cookies & Cream', variants: [{ name: 'Single Scoop', price: 160 }, { name: 'Double Scoop', price: 300 }] },
      { name: 'Strawberry Cheesecake', variants: [{ name: 'Single Scoop', price: 160 }, { name: 'Double Scoop', price: 300 }] },
    ],
  },
  {
    name: 'Falooda',
    products: [
      { name: 'Falooda Glass', variants: [{ name: 'Small Glass', price: 380 }, { name: 'Large Glass', price: 450 }] },
    ],
  },
  {
    name: 'Desserts',
    products: [
      { name: 'Sizzling Brownie', variants: [{ name: 'Regular', price: 450 }] },
      { name: 'Single Chocolate Cookie', variants: [{ name: 'Regular', price: 350 }] },
      { name: 'Double Chocolate Cookie', variants: [{ name: 'Regular', price: 400 }] },
      { name: 'Brownie', variants: [{ name: 'Regular', price: 350 }] },
      { name: 'Nutella Fudge Brownie', variants: [{ name: 'Regular', price: 400 }] },
      { name: 'Espresso Loaf', variants: [{ name: 'Regular', price: 500 }] },
      { name: 'Single Chocolate Banana Bread', variants: [{ name: 'Regular', price: 350 }] },
      { name: 'Double Chocolate Banana Bread', variants: [{ name: 'Regular', price: 350 }] },
    ],
  },
  {
    name: 'Extras',
    products: [
      { name: 'Water Bottle 500ml', isKitchenItem: false, variants: [{ name: 'Regular', price: 100 }] },
    ],
  },
];

const COFFEE_ADDONS = [
  { name: 'Extra Espresso Shot', extraPrice: 330 },
  { name: 'Extra Syrup', extraPrice: 200 },
  { name: 'Whipped Cream', extraPrice: 150 },
];

async function main() {
  // 1. Save safety backup of existing menu before replacing
  const [categories, products, variants, modifierGroups, modifiers] = await Promise.all([
    prisma.category.findMany(),
    prisma.product.findMany(),
    prisma.productVariant.findMany(),
    prisma.modifierGroup.findMany(),
    prisma.modifier.findMany(),
  ]);

  const backupsDir = path.resolve(__dirname, '../backups');
  if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir, { recursive: true });
  const backupFile = path.join(backupsDir, `pre-menu-replace-${Date.now()}.json`);
  fs.writeFileSync(
    backupFile,
    JSON.stringify({ categories, products, variants, modifierGroups, modifiers }, null, 2),
    'utf-8'
  );
  console.log(`Saved pre-replacement menu backup to: ${backupFile}`);

  // 2. Atomic menu replacement (soft-archives old menu so order history stays 100% intact)
  const summary = await prisma.$transaction(
    async (tx) => {
      await tx.productVariant.updateMany({
        where: { isActive: true },
        data: { isActive: false, isAvailable: false },
      });
      await tx.product.updateMany({
        where: { isActive: true },
        data: { isActive: false, isAvailable: false, showOnWebsite: false },
      });
      await tx.category.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      });

      // Cleanly archive or delete old modifier groups
      await tx.productModifierGroup.deleteMany({});
      const oldGroups = await tx.modifierGroup.findMany({
        where: { isActive: true },
        select: { id: true },
      });
      for (const grp of oldGroups) {
        const usedCount = await tx.orderItemModifier.count({
          where: { modifier: { modifierGroupId: grp.id } },
        });
        if (usedCount === 0) {
          await tx.modifierGroup.delete({ where: { id: grp.id } });
        } else {
          await tx.modifierGroup.update({ where: { id: grp.id }, data: { isActive: false } });
          await tx.modifier.updateMany({ where: { modifierGroupId: grp.id }, data: { isActive: false } });
        }
      }

      // Create Coffee Add-ons modifier group
      const addonsGroup = await tx.modifierGroup.create({
        data: {
          name: 'Coffee Add-ons',
          isRequired: false,
          minSelection: 0,
          maxSelection: 3,
          isActive: true,
          modifiers: {
            create: COFFEE_ADDONS.map((m) => ({
              name: m.name,
              extraPrice: m.extraPrice,
              isActive: true,
            })),
          },
        },
      });

      const categoryRows: Array<{
        id: string;
        name: string;
        sortOrder: number;
        isTaxable: boolean;
        isActive: boolean;
      }> = [];
      const productRows: Array<{
        id: string;
        categoryId: string;
        name: string;
        isKitchenItem: boolean;
        isAvailable: boolean;
        showOnWebsite: boolean;
        isActive: boolean;
      }> = [];
      const variantRows: Array<{
        id: string;
        productId: string;
        name: string;
        price: number;
        costPrice: number;
        isDefault: boolean;
        isAvailable: boolean;
        isActive: boolean;
      }> = [];
      const addonProductIds: string[] = [];

      for (let cIdx = 0; cIdx < NEW_MENU.length; cIdx++) {
        const cat = NEW_MENU[cIdx];
        const catId = randomUUID();
        categoryRows.push({
          id: catId,
          name: cat.name,
          sortOrder: cIdx + 1,
          isTaxable: true,
          isActive: true,
        });

        for (const prod of cat.products) {
          const prodId = randomUUID();
          productRows.push({
            id: prodId,
            categoryId: catId,
            name: prod.name,
            isKitchenItem: prod.isKitchenItem ?? true,
            isAvailable: true,
            showOnWebsite: true,
            isActive: true,
          });

          prod.variants.forEach((v, vIdx) => {
            variantRows.push({
              id: randomUUID(),
              productId: prodId,
              name: v.name,
              price: v.price,
              costPrice: 0,
              isDefault: vIdx === 0,
              isAvailable: true,
              isActive: true,
            });
          });

          if (cat.attachCoffeeAddons) {
            addonProductIds.push(prodId);
          }
        }
      }

      await tx.category.createMany({ data: categoryRows });
      await tx.product.createMany({ data: productRows });
      await tx.productVariant.createMany({ data: variantRows });

      if (addonProductIds.length > 0) {
        await tx.productModifierGroup.createMany({
          data: addonProductIds.map((productId) => ({
            productId,
            modifierGroupId: addonsGroup.id,
          })),
        });
      }

      return {
        catCount: categoryRows.length,
        prodCount: productRows.length,
        varCount: variantRows.length,
        addonLinks: addonProductIds.length,
      };
    },
    { maxWait: 15000, timeout: 45000 }
  );

  console.log(
    `Menu replaced successfully: ${summary.catCount} categories, ${summary.prodCount} products, ${summary.varCount} variants, ${summary.addonLinks} products linked to Coffee Add-ons.`
  );
}

main()
  .catch((err) => {
    console.error('Failed to replace menu:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

