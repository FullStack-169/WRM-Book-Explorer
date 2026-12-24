import mongoose from 'mongoose';
import { app } from './app.js';
import { MenuItem } from './models/MenuItem.js';

const port = Number(process.env.PORT ?? 3001);
const uri = process.env.MONGODB_URI;

if (!uri) {
  console.error('Missing MONGODB_URI environment variable. Check backend/.env.');
  process.exit(1);
}

const initialMenus = [
  { name: 'Matcha Cream Frappe with Java Chip', category: 'tea', price: 145, description: 'Rich Uji matcha blended with milk and extra chocolate java chips.', image: '', badge: 'Signature' },
  { name: 'Rose Pastel Latte', category: 'coffee', price: 120, description: 'Velvety espresso infused with organic rose petals and oat milk.', image: '', badge: 'Best Seller' },
  { name: 'Lavender Honey Cold Brew', category: 'coffee', price: 115, description: 'Slow-steeped cold brew topped with floral lavender honey foam.', image: '', badge: 'Floral Pick' },
  { name: 'Butterfly Pea Yuzu Fizz', category: 'tea', price: 110, description: 'Sparkling yuzu citrus layered with pastel purple butterfly pea tea.', image: '', badge: 'Refreshing' },
  { name: 'Strawberry Cloud Matcha', category: 'tea', price: 135, description: 'Fresh strawberry puree under ceremonial matcha and sweet cream.', image: '', badge: 'Popular' },
  { name: 'Caramel Macchiato Blossom', category: 'coffee', price: 125, description: 'Smooth steamed milk marked with espresso and buttery caramel drizzle.', image: '', badge: 'Classic' },
  { name: 'Sakura White Peach Oolong', category: 'tea', price: 105, description: 'Fragrant white peach oolong brewed with delicate sakura notes.', image: '', badge: 'Light & Floral' },
  { name: 'Almond Butter Croissant', category: 'bakery', price: 95, description: 'Flaky French pastry baked golden with toasted sliced almonds.', image: '', badge: 'Fresh Baked' },
  { name: 'Pastel Berry Scone', category: 'bakery', price: 85, description: 'Buttery British scone studded with cranberries and white chocolate glaze.', image: '', badge: 'Sweet Treat' }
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

  app.listen(port, () => console.log(`Dreamy Cups API running on http://localhost:${port}`));
} catch (err) {
  console.error('MongoDB connection failed:', err?.message ?? err);
  console.error('Make sure the MongoDB service/container is running and MONGODB_URI is correct.');
  process.exit(1);
}