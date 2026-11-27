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

  // 4b. Ingredients for Coffee Add-ons & Ice Cream Toppings
  const whippedCream = await prisma.ingredient.upsert({
    where: { sku: 'RAW-WHIP-CREAM' },
    update: {},
    create: {
      name: 'Whipped Cream',
      sku: 'RAW-WHIP-CREAM',
      baseUnitId: ml.id,
      currentStock: 5000,
      lowStockThreshold: 500,
      costPerBaseUnit: 1.2,
    },
  });

  const flavoredSyrup = await prisma.ingredient.upsert({
    where: { sku: 'RAW-SYRUP' },
    update: {},
    create: {
      name: 'Flavored Syrup',
      sku: 'RAW-SYRUP',
      baseUnitId: ml.id,
      currentStock: 5000,
      lowStockThreshold: 500,
      costPerBaseUnit: 1.5,
    },
  });

  const chocChips = await prisma.ingredient.upsert({
    where: { sku: 'RAW-CHOC-CHIPS' },
    update: {},
    create: {
      name: 'Chocolate Chips',
      sku: 'RAW-CHOC-CHIPS',
      baseUnitId: g.id,
      currentStock: 5000,
      lowStockThreshold: 500,
      costPerBaseUnit: 2.0,
    },
  });

  const caramelDrizzle = await prisma.ingredient.upsert({
    where: { sku: 'RAW-CARAMEL' },
    update: {},
    create: {
      name: 'Caramel Drizzle',
      sku: 'RAW-CARAMEL',
      baseUnitId: ml.id,
      currentStock: 4000,
      lowStockThreshold: 400,
      costPerBaseUnit: 1.8,
    },
  });

  const oreoCrumbs = await prisma.ingredient.upsert({
    where: { sku: 'RAW-OREO-CRUMB' },
    update: {},
    create: {
      name: 'Oreo Crumbs',
      sku: 'RAW-OREO-CRUMB',
      baseUnitId: g.id,
      currentStock: 4000,
      lowStockThreshold: 400,
      costPerBaseUnit: 2.2,
    },
  });

  const sprinkles = await prisma.ingredient.upsert({
    where: { sku: 'RAW-SPRINKLES' },
    update: {},
    create: {
      name: 'Rainbow Sprinkles',
      sku: 'RAW-SPRINKLES',
      baseUnitId: g.id,
      currentStock: 3000,
      lowStockThreshold: 300,
      costPerBaseUnit: 1.4,
    },
  });

  // 4c. Remove standalone Add-ons category from menu if it exists
  const oldAddonsCat = await prisma.category.findFirst({ where: { name: 'Add-ons' } });
  if (oldAddonsCat) {
    await prisma.product.updateMany({
      where: { categoryId: oldAddonsCat.id },
      data: { isActive: false },
    });
    await prisma.category.update({
      where: { id: oldAddonsCat.id },
      data: { isActive: false },
    });
  }

  // 4d. ModifierGroups: Coffee Add-ons & Ice Cream Extra Toppings
  let coffeeAddonsGroup = await prisma.modifierGroup.findFirst({
    where: { name: 'Coffee Add-ons' },
    include: { modifiers: true },
  });
  if (!coffeeAddonsGroup) {
    coffeeAddonsGroup = await prisma.modifierGroup.create({
      data: {
        name: 'Coffee Add-ons',
        isRequired: false,
        minSelection: 0,
        maxSelection: 5,
        modifiers: {
          create: [
            {
              name: 'Extra Espresso Shot',
              extraPrice: 120,
              ingredientId: coffeeBeans.id,
              ingredientQuantity: 9,
            },
            {
              name: 'Whipped Cream',
              extraPrice: 80,
              ingredientId: whippedCream.id,
              ingredientQuantity: 30,
            },
            {
              name: 'Flavored Syrup',
              extraPrice: 90,
              ingredientId: flavoredSyrup.id,
              ingredientQuantity: 20,
            },
          ],
        },
      },
      include: { modifiers: true },
    });
  }

  let iceCreamToppingsGroup = await prisma.modifierGroup.findFirst({
    where: { name: 'Extra Toppings' },
    include: { modifiers: true },
  });
  if (!iceCreamToppingsGroup) {
    iceCreamToppingsGroup = await prisma.modifierGroup.create({
      data: {
        name: 'Extra Toppings',
        isRequired: false,
        minSelection: 0,
        maxSelection: 5,
        modifiers: {
          create: [
            {
              name: 'Chocolate Chips',
              extraPrice: 70,
              ingredientId: chocChips.id,
              ingredientQuantity: 20,
            },
            {
              name: 'Caramel Drizzle',
              extraPrice: 60,
              ingredientId: caramelDrizzle.id,
              ingredientQuantity: 20,
            },
            {
              name: 'Oreo Crumbs',
              extraPrice: 80,
              ingredientId: oreoCrumbs.id,
              ingredientQuantity: 20,
            },
            {
              name: 'Rainbow Sprinkles',
              extraPrice: 50,
              ingredientId: sprinkles.id,
              ingredientQuantity: 15,
            },
          ],
        },
      },
      include: { modifiers: true },
    });
  }

  // Link Coffee Add-ons to Hot Coffee, Iced Coffee, Frappes
  const coffeeCategories = await prisma.category.findMany({
    where: { name: { in: ['Hot Coffee', 'Iced Coffee', 'Frappes'] }, isActive: true },
    include: { products: { select: { id: true } } },
  });
  for (const cat of coffeeCategories) {
    for (const prod of cat.products) {
      await prisma.productModifierGroup.upsert({
        where: {
          productId_modifierGroupId: {
            productId: prod.id,
            modifierGroupId: coffeeAddonsGroup.id,
          },
        },
        update: {},
        create: {
          productId: prod.id,
          modifierGroupId: coffeeAddonsGroup.id,
        },
      });
    }
  }

  // Link Extra Toppings to Gelato & Ice Cream
  const iceCreamCategories = await prisma.category.findMany({
    where: { name: { in: ['Gelato & Ice Cream'] }, isActive: true },
    include: { products: { select: { id: true } } },
  });
  for (const cat of iceCreamCategories) {
    for (const prod of cat.products) {
      await prisma.productModifierGroup.upsert({
        where: {
          productId_modifierGroupId: {
            productId: prod.id,
            modifierGroupId: iceCreamToppingsGroup.id,
          },
        },
        update: {},
        create: {
          productId: prod.id,
          modifierGroupId: iceCreamToppingsGroup.id,
        },
      });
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
