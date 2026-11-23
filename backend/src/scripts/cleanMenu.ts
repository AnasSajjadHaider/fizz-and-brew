import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function cleanOldMenu() {
  console.log('--- Cleaning Old Menu & Seed Data ---');

  console.log('Deleting OrderItemModifiers and OrderItems...');
  await prisma.orderItemModifier.deleteMany();
  await prisma.orderItem.deleteMany();

  console.log('Deleting OrderAuditLogs and Orders...');
  await prisma.orderAuditLog.deleteMany();
  await prisma.order.deleteMany();

  console.log('Deleting RecipeItems and Recipes...');
  await prisma.recipeItem.deleteMany();
  await prisma.recipe.deleteMany();

  console.log('Deleting ProductModifierGroups...');
  await prisma.productModifierGroup.deleteMany();

  console.log('Deleting ProductVariants...');
  await prisma.productVariant.deleteMany();

  console.log('Deleting Products...');
  const deletedProducts = await prisma.product.deleteMany();
  console.log(`Deleted ${deletedProducts.count} products.`);

  console.log('Deleting Categories...');
  const deletedCategories = await prisma.category.deleteMany();
  console.log(`Deleted ${deletedCategories.count} categories.`);

  const remainingCats = await prisma.category.count();
  const remainingProds = await prisma.product.count();
  console.log(`Remaining in DB -> Categories: ${remainingCats}, Products: ${remainingProds}`);
  console.log('Menu database is now completely clean and empty.');
}

cleanOldMenu()
  .catch((err) => {
    console.error('Error cleaning menu:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
