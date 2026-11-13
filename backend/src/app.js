import express from 'express';
import { randomUUID } from 'node:crypto';
import { MenuItem } from './models/MenuItem.js';
import { Order } from './models/Order.js';

export const app = express();
app.disable('x-powered-by');

app.use((req, res, next) => {
  req.requestId = randomUUID();
  res.set('X-Request-Id', req.requestId);
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json());

const toApiMenu = doc => ({
  id: String(doc._id),
  name: doc.name,
  category: doc.category,
  price: doc.price,
  description: doc.description,
  badge: doc.badge
});

app.get('/api/menu', async (req, res) => {
  const docs = await MenuItem.find().sort({ _id: 1 });
  res.json({ data: docs.map(toApiMenu) });
});

app.post('/api/menu', async (req, res) => {
  const { name, category, price, description, badge } = req.body ?? {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanDesc = typeof description === 'string' ? description.trim() : '';
  const numPrice = Number(price);

  if (cleanName.length < 3 || !['coffee', 'tea', 'bakery'].includes(category) || !Number.isFinite(numPrice) || numPrice <= 0 || !cleanDesc) {
    return res.status(422).type('application/problem+json').json({
      type: 'about:blank',
      title: 'Invalid menu input',
      status: 422,
      requestId: req.requestId
    });
  }

  try {
    const doc = await MenuItem.create({
      name: cleanName,
      nameKey: cleanName.toLocaleLowerCase(),
      category,
      price: numPrice,
      description: cleanDesc,
      badge: badge || 'New Arrival'
    });
    res.status(201).json({ data: toApiMenu(doc) });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).type('application/problem+json').json({
        type: 'about:blank',
        title: 'Duplicate menu name',
        status: 409,
        requestId: req.requestId
      });
    }
    throw err;
  }
});

app.get('/api/orders', async (req, res) => {
  const docs = await Order.find().sort({ createdAt: -1 }).limit(10);
  res.json({
    data: docs.map(d => ({
      id: String(d._id),
      customerName: d.customerName,
      pickupNote: d.pickupNote,
      items: d.items,
      totalAmount: d.totalAmount,
      createdAt: d.createdAt
    }))
  });
});

app.post('/api/orders', async (req, res) => {
  const { customerName, pickupNote, items } = req.body ?? {};
  const cleanCustomer = typeof customerName === 'string' ? customerName.trim() : '';

  if (cleanCustomer.length < 2 || !Array.isArray(items) || items.length === 0) {
    return res.status(422).type('application/problem+json').json({
      type: 'about:blank',
      title: 'Invalid order data',
      status: 422,
      requestId: req.requestId
    });
  }

  const totalAmount = items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
  const doc = await Order.create({
    customerName: cleanCustomer,
    pickupNote: typeof pickupNote === 'string' && pickupNote.trim() ? pickupNote.trim() : 'Dine-in',
    items,
    totalAmount
  });

  res.status(201).json({
    data: {
      id: String(doc._id),
      customerName: doc.customerName,
      pickupNote: doc.pickupNote,
      items: doc.items,
      totalAmount: doc.totalAmount,
      createdAt: doc.createdAt
    }
  });
});
