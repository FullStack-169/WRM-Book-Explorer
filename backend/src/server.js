import mongoose from 'mongoose';
import { app } from './app.js';
import { MenuItem } from './models/MenuItem.js';

const port = Number(process.env.PORT ?? 3001);
const uri = process.env.MONGODB_URI;

const initialMenus = [
  { name: 'Matcha Cream Frappe with Java Chip', category: 'tea', price: 145, description: 'Rich Uji matcha blended with milk and extra chocolate java chips.', badge: 'Signature' },
  { name: 'Rose Pastel Latte', category: 'coffee', price: 120, description: 'Velvety espresso infused with organic rose petals and oat milk.', badge: 'Best Seller' },
  { name: 'Lavender Honey Cold Brew', category: 'coffee', price: 115, description: 'Slow-steeped cold brew topped with floral lavender honey foam.', badge: 'Floral Pick' },
  { name: 'Butterfly Pea Yuzu Fizz', category: 'tea', price: 110, description: 'Sparkling yuzu citrus layered with pastel purple butterfly pea tea.', badge: 'Refreshing' },
  { name: 'Strawberry Cloud Matcha', category: 'tea', price: 135, description: 'Fresh strawberry puree under ceremonial matcha and sweet cream.', badge: 'Popular' },
  { name: 'Caramel Macchiato Blossom', category: 'coffee', price: 125, description: 'Smooth steamed milk marked with espresso and buttery caramel drizzle.', badge: 'Classic' },
  { name: 'Sakura White Peach Oolong', category: 'tea', price: 105, description: 'Fragrant white peach oolong brewed with delicate sakura notes.', badge: 'Light & Floral' },
  { name: 'Almond Butter Croissant', category: 'bakery', price: 95, description: 'Flaky French pastry baked golden with toasted sliced almonds.', badge: 'Fresh Baked' },
  { name: 'Pastel Berry Scone', category: 'bakery', price: 85, description: 'Buttery British scone studded with cranberries and white chocolate glaze.', badge: 'Sweet Treat' }
];

try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  await MenuItem.init();

  const count = await MenuItem.countDocuments();
  if (count === 0) {
    for (const item of initialMenus) {
      await MenuItem.create({ ...item, nameKey: item.name.toLocaleLowerCase() });
    }
    console.log('Seeded 9 initial Dreamy Cups menus into MongoDB!');
  }

  app.listen(port, () => console.log('Dreamy Cups API running on http://localhost:' + port));
} catch (err) {
  console.error('MongoDB connection failed. Make sure Docker container is running.');
  process.exit(1);
}
