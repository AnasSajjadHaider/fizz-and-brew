import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

export async function seed() {
  console.log('Seeding Fizz & Brew database...');

  // 1. Units
  const ml = await prisma.unit.upsert({
    where: { symbol: 'ml' },
    update: {},
    create: { name: 'Milliliter', symbol: 'ml', conversionFactor: 1 },
  });

  const g = await prisma.unit.upsert({
    where: { symbol: 'g' },
    update: {},
    create: { name: 'Gram', symbol: 'g', conversionFactor: 1 },
  });

  const pcs = await prisma.unit.upsert({
    where: { symbol: 'pcs' },
    update: {},
    create: { name: 'Piece', symbol: 'pcs', conversionFactor: 1 },
  });

  await prisma.unit.upsert({
    where: { symbol: 'L' },
    update: {},
    create: { name: 'Liter', symbol: 'L', baseUnitId: ml.id, conversionFactor: 1000 },
  });

  await prisma.unit.upsert({
    where: { symbol: 'kg' },
    update: {},
    create: { name: 'Kilogram', symbol: 'kg', baseUnitId: g.id, conversionFactor: 1000 },
  });

  // 2. Staff Users (Salted bcrypt passwords)
  const passwordSalt = await bcrypt.genSalt(10);
  const defaultPasswordHash = await bcrypt.hash('admin123', passwordSalt);

  await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      name: 'Super Admin',
      username: 'admin',
      passwordHash: defaultPasswordHash,
      role: UserRole.SUPER_ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { username: 'cashier' },
    update: {},
    create: {
      name: 'Counter Cashier',
      username: 'cashier',
      passwordHash: defaultPasswordHash,
      role: UserRole.COUNTER,
    },
  });

  await prisma.user.upsert({
    where: { username: 'waiter' },
    update: {},
    create: {
      name: 'Floor Waiter',
      username: 'waiter',
      passwordHash: defaultPasswordHash,
      role: UserRole.WAITER,
    },
  });

  await prisma.user.upsert({
    where: { username: 'barista' },
    update: {},
    create: {
      name: 'Head Barista',
      username: 'barista',
      passwordHash: defaultPasswordHash,
      role: UserRole.BARISTA,
    },
  });

  // 3. Categories
  const categories = [
    { name: 'Hot Coffee', sortOrder: 1 },
    { name: 'Iced Coffee', sortOrder: 2 },
    { name: 'Frappes', sortOrder: 3 },
    { name: 'Fizz & Mocktail Sodas', sortOrder: 4 },
    { name: 'Gelato & Ice Cream', sortOrder: 5 },
    { name: 'Shakes', sortOrder: 6 },
    { name: 'Falooda', sortOrder: 7 },
    { name: 'Add-ons', sortOrder: 8 },
  ];

  for (const cat of categories) {
    const existing = await prisma.category.findFirst({ where: { name: cat.name } });
    if (!existing) {
      await prisma.category.create({ data: cat });
    }
  }

  // 4. Sample Raw Ingredients
  const milk = await prisma.ingredient.upsert({
    where: { sku: 'RAW-MILK' },
    update: {},
    create: {
      name: 'Whole Milk',
      sku: 'RAW-MILK',
      baseUnitId: ml.id,
      currentStock: 50000,
      lowStockThreshold: 5000,
      costPerBaseUnit: 0.28,
    },
  });

  const ice = await prisma.ingredient.upsert({
    where: { sku: 'RAW-ICE' },
    update: {},
    create: {
      name: 'Crushed Ice',
      sku: 'RAW-ICE',
      baseUnitId: g.id,
      currentStock: 100000,
      lowStockThreshold: 10000,
      costPerBaseUnit: 0.01,
    },
  });

  const frappePowder = await prisma.ingredient.upsert({
    where: { sku: 'RAW-FRAPPE-PWD' },
    update: {},
    create: {
      name: 'Frappe Base Powder',
      sku: 'RAW-FRAPPE-PWD',
      baseUnitId: g.id,
      currentStock: 15000,
      lowStockThreshold: 1500,
      costPerBaseUnit: 2.5,
    },
  });

  const iceCream = await prisma.ingredient.upsert({
    where: { sku: 'RAW-ICECREAM' },
    update: {},
    create: {
      name: 'Vanilla Ice Cream',
      sku: 'RAW-ICECREAM',
      baseUnitId: ml.id,
      currentStock: 25000,
      lowStockThreshold: 2500,
      costPerBaseUnit: 1.5,
    },
  });

  const coffeeBeans = await prisma.ingredient.upsert({
    where: { sku: 'RAW-BEANS' },
    update: {},
    create: {
      name: 'Espresso Coffee Beans',
      sku: 'RAW-BEANS',
      baseUnitId: g.id,
      currentStock: 10000,
      lowStockThreshold: 1000,
      costPerBaseUnit: 4.0,
    },
  });

  const regCup = await prisma.ingredient.upsert({
    where: { sku: 'PKG-CUP-REG' },
    update: {},
    create: {
      name: 'Regular 12oz Cold Cup',
      sku: 'PKG-CUP-REG',
      baseUnitId: pcs.id,
      currentStock: 500,
      lowStockThreshold: 50,
      costPerBaseUnit: 15.0,
    },
  });

  const lrgCup = await prisma.ingredient.upsert({
    where: { sku: 'PKG-CUP-LRG' },
    update: {},
    create: {
      name: 'Large 16oz Cold Cup',
      sku: 'PKG-CUP-LRG',
      baseUnitId: pcs.id,
      currentStock: 500,
      lowStockThreshold: 50,
      costPerBaseUnit: 20.0,
    },
  });

  // 5. Sample Product: Caramel Frappe with Regular & Large Variants + Recipes
  const frappeCategory = await prisma.category.findFirst({ where: { name: 'Frappes' } });
  if (frappeCategory) {
    let product = await prisma.product.findFirst({ where: { name: 'Caramel Frappe' } });
    if (!product) {
      product = await prisma.product.create({
        data: {
          categoryId: frappeCategory.id,
          name: 'Caramel Frappe',
          description: 'Blended ice coffee topped with rich caramel and ice cream',
          isKitchenItem: true,
          variants: {
            create: [
              {
                name: 'Regular',
                price: 850,
                costPrice: 280,
                isDefault: true,
              },
              {
                name: 'Large',
                price: 1150,
                costPrice: 380,
                isDefault: false,
              },
            ],
          },
        },
      });

      // Fetch created variants to attach recipes
      const variants = await prisma.productVariant.findMany({ where: { productId: product.id } });
      const regVariant = variants.find((v) => v.name === 'Regular');
      const lrgVariant = variants.find((v) => v.name === 'Large');

      if (regVariant) {
        await prisma.recipe.create({
          data: {
            productVariantId: regVariant.id,
            yieldQuantity: 1,
            items: {
              create: [
                { ingredientId: milk.id, quantityRequired: 35 },
                { ingredientId: ice.id, quantityRequired: 110 },
                { ingredientId: frappePowder.id, quantityRequired: 30 },
                { ingredientId: iceCream.id, quantityRequired: 90 },
                { ingredientId: regCup.id, quantityRequired: 1 },
              ],
            },
          },
        });
      }

      if (lrgVariant) {
        await prisma.recipe.create({
          data: {
            productVariantId: lrgVariant.id,
            yieldQuantity: 1,
            items: {
              create: [
                { ingredientId: milk.id, quantityRequired: 50 },
                { ingredientId: ice.id, quantityRequired: 150 },
                { ingredientId: frappePowder.id, quantityRequired: 45 },
                { ingredientId: iceCream.id, quantityRequired: 120 },
                { ingredientId: lrgCup.id, quantityRequired: 1 },
              ],
            },
          },
        });
      }
    }
  }

  console.log('Seeding completed successfully!');
}

if (process.env.NODE_ENV !== 'test') {
  seed()
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
