import express from 'express';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { MenuItem, isValidImageUrl } from './models/MenuItem.js';
import { Order, ALLOWED_SWEETNESS, ALLOWED_PICKUP_NOTES } from './models/Order.js';

const ALLOWED_CATEGORIES = ['coffee', 'tea', 'bakery'];
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? '*';

export const app = express();
app.disable('x-powered-by');

app.use((req, res, next) => {
  req.requestId = randomUUID();
  res.set('X-Request-Id', req.requestId);
  res.set('Access-Control-Allow-Origin', CORS_ORIGIN);
  res.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: '100kb' }));

const sendProblem = (res, { status, title, detail, errors, requestId }) => {
  const payload = {
    type: 'about:blank',
    title,
    status,
    requestId
  };
  if (detail) payload.detail = detail;
  if (errors && Object.keys(errors).length > 0) payload.errors = errors;
  return res.status(status).type('application/problem+json').json(payload);
};

const parseNumericInput = value => {
  const validType =
    typeof value === 'number' || (typeof value === 'string' && value.trim() !== '');
  return validType ? Number(value) : NaN;
};

const toApiMenu = doc => ({
  id: String(doc._id),
  name: doc.name,
  category: doc.category,
  price: doc.price,
  description: doc.description,
  image: doc.image ?? '',
  badge: doc.badge,
  inStock: doc.inStock
});

const toApiOrder = doc => ({
  id: String(doc._id),
  customerName: doc.customerName,
  pickupNote: doc.pickupNote,
  items: doc.items,
  totalAmount: doc.totalAmount,
  status: doc.status,
  createdAt: doc.createdAt
});

app.get('/api/health', (req, res) => {
  const isConnected = mongoose.connection.readyState === 1;
  res.status(isConnected ? 200 : 503).json({
    status: isConnected ? 'ok' : 'degraded',
    database: isConnected ? 'connected' : 'disconnected',
    requestId: req.requestId
  });
});

app.get('/api/menu', async (req, res) => {
  const docs = await MenuItem.find().sort({ _id: 1 });
  res.json({ data: docs.map(toApiMenu) });
});

app.post('/api/menu', async (req, res) => {
  const { name, category, price, description, badge, image } = req.body ?? {};
  const errors = {};

  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanDesc = typeof description === 'string' ? description.trim() : '';
  const cleanBadge = typeof badge === 'string' && badge.trim() ? badge.trim() : 'New Arrival';
  const numPrice = parseNumericInput(price);

  if (cleanName.length < 3) {
    errors.name = 'Menu name must be at least 3 characters.';
  }
  if (!ALLOWED_CATEGORIES.includes(category)) {
    errors.category = `Category must be one of: ${ALLOWED_CATEGORIES.join(', ')}.`;
  }
  if (!Number.isFinite(numPrice) || numPrice < 1) {
    errors.price = 'Price must be a valid number of at least 1.';
  }
  if (!cleanDesc) {
    errors.description = 'Description is required.';
  }

  let cleanImage = '';
  if (image !== undefined && image !== null) {
    if (typeof image !== 'string') {
      errors.image = 'Image URL must be a string.';
    } else {
      cleanImage = image.trim();
      if (cleanImage !== '' && !isValidImageUrl(cleanImage)) {
        errors.image = 'Image URL must start with http:// or https://.';
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return sendProblem(res, {
      status: 422,
      title: 'Invalid menu input',
      detail: 'Please fix the invalid menu fields and try again.',
      errors,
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
      image: cleanImage,
      badge: cleanBadge
    });
    res.status(201).json({ data: toApiMenu(doc) });
  } catch (err) {
    if (err?.code === 11000) {
      return sendProblem(res, {
        status: 409,
        title: 'Duplicate menu name',
        detail: `A menu item named "${cleanName}" already exists.`,
        requestId: req.requestId
      });
    }
    throw err;
  }
});

app.get('/api/orders', async (req, res) => {
  const docs = await Order.find().sort({ createdAt: -1 }).limit(10);
  res.json({ data: docs.map(toApiOrder) });
});

app.post('/api/orders', async (req, res) => {
  const { customerName, pickupNote, items } = req.body ?? {};
  const errors = {};

  const cleanCustomer = typeof customerName === 'string' ? customerName.trim() : '';
  if (cleanCustomer.length < 2) {
    errors.customerName = 'Customer name must be at least 2 characters.';
  }

  let cleanPickupNote = 'Dine-in';
  if (pickupNote !== undefined && pickupNote !== null) {
    if (typeof pickupNote !== 'string') {
      errors.pickupNote = 'Pickup option must be a string.';
    } else if (pickupNote.trim() !== '') {
      cleanPickupNote = pickupNote.trim();
      if (!ALLOWED_PICKUP_NOTES.includes(cleanPickupNote)) {
        errors.pickupNote = `Pickup option must be one of: ${ALLOWED_PICKUP_NOTES.join(', ')}.`;
      }
    }
  }

  const normalizedItems = [];
  if (!Array.isArray(items) || items.length === 0) {
    errors.items = 'Order must contain at least one item.';
  } else {
    items.forEach((rawItem, index) => {
      const id = typeof rawItem?.menuItemId === 'string' ? rawItem.menuItemId.trim() : '';
      const qty = parseNumericInput(rawItem?.quantity);
      const sweetness = typeof rawItem?.sweetness === 'string' ? rawItem.sweetness.trim() : '';

      if (!mongoose.isValidObjectId(id)) {
        errors[`items[${index}].menuItemId`] = 'Valid menuItemId is required.';
      }
      if (!Number.isInteger(qty) || qty < 1) {
        errors[`items[${index}].quantity`] = 'Quantity must be a positive integer.';
      }
      if (!ALLOWED_SWEETNESS.includes(sweetness)) {
        errors[`items[${index}].sweetness`] = `Sweetness must be one of: ${ALLOWED_SWEETNESS.join(', ')}.`;
      }

      normalizedItems.push({ menuItemId: id, quantity: qty, sweetness });
    });
  }

  if (Object.keys(errors).length > 0) {
    return sendProblem(res, {
      status: 422,
      title: 'Invalid order data',
      detail: 'Please fix the invalid order fields and try again.',
      errors,
      requestId: req.requestId
    });
  }

  // Look up authoritative menu prices from MongoDB instead of trusting client prices
  const uniqueIds = [...new Set(normalizedItems.map(item => item.menuItemId))];
  const menuDocs = await MenuItem.find({ _id: { $in: uniqueIds } });
  const menuById = new Map(menuDocs.map(doc => [String(doc._id), doc]));

  const verifiedItems = [];
  for (const item of normalizedItems) {
    const menuDoc = menuById.get(item.menuItemId);
    if (!menuDoc) {
      return sendProblem(res, {
        status: 404,
        title: 'Menu item not found',
        detail: `Menu item "${item.menuItemId}" does not exist.`,
        requestId: req.requestId
      });
    }
    if (menuDoc.inStock === false) {
      return sendProblem(res, {
        status: 409,
        title: 'Menu item out of stock',
        detail: `"${menuDoc.name}" is currently unavailable.`,
        requestId: req.requestId
      });
    }
    verifiedItems.push({
      menuItemId: String(menuDoc._id),
      name: menuDoc.name,
      price: menuDoc.price,
      quantity: item.quantity,
      sweetness: item.sweetness
    });
  }

  const totalAmount =
    Math.round(
      verifiedItems.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100
    ) / 100;

  const doc = await Order.create({
    customerName: cleanCustomer,
    pickupNote: cleanPickupNote,
    items: verifiedItems,
    totalAmount
  });

  res.status(201).json({ data: toApiOrder(doc) });
});

app.use((req, res) => {
  sendProblem(res, {
    status: 404,
    title: 'Route not found',
    detail: `${req.method} ${req.originalUrl} does not exist.`,
    requestId: req.requestId
  });
});

app.use((err, req, res, _next) => {
  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)) {
    return sendProblem(res, {
      status: 400,
      title: 'Malformed JSON body',
      detail: 'Request body must be valid JSON.',
      requestId: req.requestId
    });
  }
  if (err?.name === 'ValidationError') {
    const errors = {};
    for (const [field, fieldErr] of Object.entries(err.errors ?? {})) {
      errors[field] = fieldErr.message;
    }
    return sendProblem(res, {
      status: 422,
      title: 'Validation failed',
      detail: 'One or more fields failed schema validation.',
      errors,
      requestId: req.requestId
    });
  }
  if (err?.name === 'CastError') {
    return sendProblem(res, {
      status: 400,
      title: 'Invalid identifier format',
      detail: 'The provided identifier is not valid.',
      requestId: req.requestId
    });
  }
  if (err?.code === 11000) {
    return sendProblem(res, {
      status: 409,
      title: 'Duplicate resource',
      detail: 'A record with the same unique key already exists.',
      requestId: req.requestId
    });
  }

  console.error(`[${req.requestId}] Unhandled API error:`, err);
  return sendProblem(res, {
    status: 500,
    title: 'Internal server error',
    detail: 'An unexpected error occurred on the server.',
    requestId: req.requestId
  });
});