import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface VariantDef {
  name: string;
  price: number;
  isDefault?: boolean;
}

interface ProductDef {
  name: string;
  variants: VariantDef[];
}

interface CategoryDef {
  name: string;
  sortOrder: number;
  products: ProductDef[];
}

const MENU_DATA: CategoryDef[] = [
  // 1. Hot Coffee
  {
    name: 'Hot Coffee',
    sortOrder: 1,
    products: [
      { name: 'Flat White', variants: [{ name: 'Regular', price: 495, isDefault: true }] },
      {
        name: 'Americano',
        variants: [
          { name: 'Regular', price: 335, isDefault: true },
          { name: 'Large', price: 485 },
        ],
      },
      {
        name: 'Cappuccino',
        variants: [
          { name: 'Regular', price: 465, isDefault: true },
          { name: 'Large', price: 665 },
        ],
      },
      {
        name: 'Latte',
        variants: [
          { name: 'Regular', price: 465, isDefault: true },
          { name: 'Large', price: 665 },
        ],
      },
      {
        name: 'Spanish Latte',
        variants: [
          { name: 'Regular', price: 495, isDefault: true },
          { name: 'Large', price: 745 },
        ],
      },
      {
        name: 'Caramel Latte',
        variants: [
          { name: 'Regular', price: 495, isDefault: true },
          { name: 'Large', price: 745 },
        ],
      },
      {
        name: 'Vanilla Latte',
        variants: [
          { name: 'Regular', price: 495, isDefault: true },
          { name: 'Large', price: 745 },
        ],
      },
      {
        name: 'Hazelnut Latte',
        variants: [
          { name: 'Regular', price: 495, isDefault: true },
          { name: 'Large', price: 745 },
        ],
      },
      {
        name: 'Cinnamon Latte',
        variants: [
          { name: 'Regular', price: 495, isDefault: true },
          { name: 'Large', price: 745 },
        ],
      },
      {
        name: 'Tiramisu Latte',
        variants: [
          { name: 'Regular', price: 495, isDefault: true },
          { name: 'Large', price: 745 },
        ],
      },
      {
        name: 'Mocha',
        variants: [
          { name: 'Regular', price: 575, isDefault: true },
          { name: 'Large', price: 785 },
        ],
      },
      {
        name: 'Hot Chocolate',
        variants: [
          { name: 'Regular', price: 450, isDefault: true },
          { name: 'Large', price: 685 },
        ],
      },
    ],
  },

  // 2. Iced Coffee
  {
    name: 'Iced Coffee',
    sortOrder: 2,
    products: [
      {
        name: 'Iced Americano',
        variants: [
          { name: 'Regular', price: 435, isDefault: true },
          { name: 'Large', price: 605 },
        ],
      },
      {
        name: 'Iced Latte',
        variants: [
          { name: 'Regular', price: 565, isDefault: true },
          { name: 'Large', price: 755 },
        ],
      },
      {
        name: 'Iced Spanish Latte',
        variants: [
          { name: 'Regular', price: 575, isDefault: true },
          { name: 'Large', price: 785 },
        ],
      },
      {
        name: 'Iced Caramel Latte',
        variants: [
          { name: 'Regular', price: 595, isDefault: true },
          { name: 'Large', price: 785 },
        ],
      },
      {
        name: 'Iced Vanilla Latte',
        variants: [
          { name: 'Regular', price: 595, isDefault: true },
          { name: 'Large', price: 785 },
        ],
      },
      {
        name: 'Iced Hazelnut Latte',
        variants: [
          { name: 'Regular', price: 595, isDefault: true },
          { name: 'Large', price: 785 },
        ],
      },
      {
        name: 'Iced Cinnamon Latte',
        variants: [
          { name: 'Regular', price: 595, isDefault: true },
          { name: 'Large', price: 785 },
        ],
      },
      {
        name: 'Iced Tiramisu Latte',
        variants: [
          { name: 'Regular', price: 595, isDefault: true },
          { name: 'Large', price: 785 },
        ],
      },
      {
        name: 'Iced Mocha',
        variants: [
          { name: 'Regular', price: 685, isDefault: true },
          { name: 'Large', price: 835 },
        ],
      },
    ],
  },

  // 3. Frappes
  {
    name: 'Frappes',
    sortOrder: 3,
    products: [
      {
        name: 'Mocha Frappe',
        variants: [
          { name: 'Regular', price: 720, isDefault: true },
          { name: 'Large', price: 920 },
        ],
      },
      {
        name: 'Oreo Frappe',
        variants: [
          { name: 'Regular', price: 720, isDefault: true },
          { name: 'Large', price: 920 },
        ],
      },
      {
        name: 'Caramel Frappe',
        variants: [
          { name: 'Regular', price: 690, isDefault: true },
          { name: 'Large', price: 890 },
        ],
      },
      {
        name: 'Vanilla Frappe',
        variants: [
          { name: 'Regular', price: 690, isDefault: true },
          { name: 'Large', price: 890 },
        ],
      },
      {
        name: 'Hazelnut Frappe',
        variants: [
          { name: 'Regular', price: 690, isDefault: true },
          { name: 'Large', price: 890 },
        ],
      },
      {
        name: 'Chocolate Frappe',
        variants: [
          { name: 'Regular', price: 690, isDefault: true },
          { name: 'Large', price: 890 },
        ],
      },
      {
        name: 'Tiramisu Frappe',
        variants: [
          { name: 'Regular', price: 690, isDefault: true },
          { name: 'Large', price: 890 },
        ],
      },
      {
        name: 'Cinnamon Frappe',
        variants: [
          { name: 'Regular', price: 690, isDefault: true },
          { name: 'Large', price: 890 },
        ],
      },
    ],
  },

  // 4. Soda
  {
    name: 'Soda',
    sortOrder: 4,
    products: [
      { name: 'Lemon', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Lychee', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Blueberry', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Strawberry', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Pineapple', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Peach', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Apple', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Red Annar', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Mango', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Pakola', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Guava', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Orange', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
    ],
  },

  // 5. Mocktail Soda
  {
    name: 'Mocktail Soda',
    sortOrder: 5,
    products: [
      { name: 'Black Current', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Bubble T', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Arabian C', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Sun Shine', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Sun Rise', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Lemon Ginger', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
      { name: 'Lemon Mint', variants: [{ name: 'Regular', price: 120, isDefault: true }, { name: 'Large', price: 140 }] },
    ],
  },

  // 6. Ice Creams
  {
    name: 'Ice Creams',
    sortOrder: 6,
    products: [
      { name: 'Cadbury', variants: [{ name: 'Single Scoop', price: 140, isDefault: true }, { name: 'Double Scoop', price: 270 }] },
      { name: 'Vanilla', variants: [{ name: 'Single Scoop', price: 140, isDefault: true }, { name: 'Double Scoop', price: 270 }] },
      { name: 'Caramel', variants: [{ name: 'Single Scoop', price: 140, isDefault: true }, { name: 'Double Scoop', price: 270 }] },
      { name: 'Blueberry', variants: [{ name: 'Single Scoop', price: 140, isDefault: true }, { name: 'Double Scoop', price: 270 }] },
      { name: 'Strawberry', variants: [{ name: 'Single Scoop', price: 140, isDefault: true }, { name: 'Double Scoop', price: 270 }] },
      { name: 'Pineapple', variants: [{ name: 'Single Scoop', price: 140, isDefault: true }, { name: 'Double Scoop', price: 270 }] },
      { name: 'Mango', variants: [{ name: 'Single Scoop', price: 140, isDefault: true }, { name: 'Double Scoop', price: 270 }] },
      { name: 'Pista', variants: [{ name: 'Single Scoop', price: 140, isDefault: true }, { name: 'Double Scoop', price: 270 }] },
      { name: 'Tutti Frutti', variants: [{ name: 'Single Scoop', price: 140, isDefault: true }, { name: 'Double Scoop', price: 270 }] },
    ],
  },

  // 7. Gelato
  {
    name: 'Gelato',
    sortOrder: 7,
    products: [
      { name: 'Chocolate Chip', variants: [{ name: 'Single Scoop', price: 160, isDefault: true }, { name: 'Double Scoop', price: 300 }] },
      { name: 'Chocolate Brownie', variants: [{ name: 'Single Scoop', price: 160, isDefault: true }, { name: 'Double Scoop', price: 300 }] },
      { name: 'Cookies & Cream', variants: [{ name: 'Single Scoop', price: 160, isDefault: true }, { name: 'Double Scoop', price: 300 }] },
      { name: 'Strawberry Cheesecake', variants: [{ name: 'Single Scoop', price: 160, isDefault: true }, { name: 'Double Scoop', price: 300 }] },
    ],
  },

  // 8. Ice Cream Shakes
  {
    name: 'Ice Cream Shakes',
    sortOrder: 8,
    products: [
      { name: 'Kitkat', variants: [{ name: 'Regular', price: 490, isDefault: true }] },
      { name: 'Oreo', variants: [{ name: 'Regular', price: 490, isDefault: true }] },
      { name: 'Brownie', variants: [{ name: 'Regular', price: 490, isDefault: true }] },
      { name: 'Chocolate', variants: [{ name: 'Regular', price: 490, isDefault: true }] },
      { name: 'Cadbury', variants: [{ name: 'Regular', price: 490, isDefault: true }] },
      { name: 'Vanilla', variants: [{ name: 'Regular', price: 450, isDefault: true }] },
      { name: 'Caramel', variants: [{ name: 'Regular', price: 450, isDefault: true }] },
      { name: 'Blueberry', variants: [{ name: 'Regular', price: 450, isDefault: true }] },
      { name: 'Mango', variants: [{ name: 'Regular', price: 450, isDefault: true }] },
      { name: 'Pista', variants: [{ name: 'Regular', price: 450, isDefault: true }] },
      { name: 'Pineapple', variants: [{ name: 'Regular', price: 450, isDefault: true }] },
      { name: 'Strawberry', variants: [{ name: 'Regular', price: 450, isDefault: true }] },
    ],
  },

  // 9. Falooda
  {
    name: 'Falooda',
    sortOrder: 9,
    products: [
      {
        name: 'Special Falooda',
        variants: [
          { name: 'Small', price: 380, isDefault: true },
          { name: 'Large', price: 450 },
        ],
      },
    ],
  },

  // 10. Add-ons
  {
    name: 'Add-ons',
    sortOrder: 10,
    products: [
      { name: 'Extra Espresso', variants: [{ name: 'Regular', price: 180, isDefault: true }] },
      { name: 'Extra Syrup', variants: [{ name: 'Regular', price: 150, isDefault: true }] },
      { name: 'Whipped Cream', variants: [{ name: 'Regular', price: 150, isDefault: true }] },
    ],
  },

  // 11. Extra
  {
    name: 'Extra',
    sortOrder: 11,
    products: [
      { name: 'Water Bottle', variants: [{ name: 'Regular', price: 100, isDefault: true }] },
    ],
  },
];

async function seedNewMenu() {
  console.log('--- Seeding Fizz & Brew Official Menu ---');

  let totalCategories = 0;
  let totalProducts = 0;
  let totalVariants = 0;

  for (const catDef of MENU_DATA) {
    const category = await prisma.category.create({
      data: {
        name: catDef.name,
        sortOrder: catDef.sortOrder,
        isActive: true,
      },
    });
    totalCategories++;
    console.log(`Created Category: ${category.name}`);

    for (const prodDef of catDef.products) {
      const product = await prisma.product.create({
        data: {
          categoryId: category.id,
          name: prodDef.name,
          isKitchenItem: true,
          isAvailable: true,
          isActive: true,
          variants: {
            create: prodDef.variants.map((v) => ({
              name: v.name,
              price: v.price,
              costPrice: 0,
              isDefault: v.isDefault ?? false,
              isAvailable: true,
              isActive: true,
            })),
          },
        },
        include: {
          variants: true,
        },
      });
      totalProducts++;
      totalVariants += product.variants.length;
    }
  }

  console.log(`\n--- Seeding Complete ---`);
  console.log(`Categories Created: ${totalCategories}`);
  console.log(`Products Created: ${totalProducts}`);
  console.log(`Variants Created: ${totalVariants}`);
}

seedNewMenu()
  .catch((err) => {
    console.error('Error seeding menu:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

