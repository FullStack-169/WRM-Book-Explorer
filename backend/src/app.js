import express from 'express';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { MenuItem, isValidImageUrl } from './models/MenuItem.js';
import {
  Order,
  ALLOWED_SWEETNESS,
  ALLOWED_PICKUP_NOTES,
  ALLOWED_ORDER_STATUSES
} from './models/Order.js';

const ALLOWED_CATEGORIES = ['coffee', 'tea', 'bakery'];
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? '*';
const OBJECT_ID_HEX = /^[a-fA-F0-9]{24}$/;

export const app = express();
app.disable('x-powered-by');

app.use((req, res, next) => {
  req.requestId = randomUUID();
  res.set('X-Request-Id', req.requestId);
  res.set('Access-Control-Allow-Origin', CORS_ORIGIN);
  res.set('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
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

const isPlainObject = value =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const isValidObjectIdHex = id =>
  typeof id === 'string' && OBJECT_ID_HEX.test(id);

const parseNumericInput = value => {
  const validType =
    typeof value === 'number' || (typeof value === 'string' && value.trim() !== '');
  return validType ? Number(value) : NaN;
};

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ensureValidId = (id, res, requestId, label) => {
  if (!isValidObjectIdHex(id)) {
    sendProblem(res, {
      status: 400,
      title: `Invalid ${label} ID`,
      detail: `${label} ID must be a 24-character hexadecimal ObjectId.`,
      requestId
    });
    return false;
  }
  return true;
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

// ---------------- MENU ENDPOINTS ----------------

app.get('/api/menu', async (req, res) => {
  const filter = {};
  const errors = {};

  if (req.query.category !== undefined && String(req.query.category).trim() !== '') {
    const category = String(req.query.category).trim().toLowerCase();
    if (!ALLOWED_CATEGORIES.includes(category)) {
      errors.category = `Category must be one of: ${ALLOWED_CATEGORIES.join(', ')}.`;
    } else {
      filter.category = category;
    }
  }

  if (req.query.inStock !== undefined && String(req.query.inStock).trim() !== '') {
    const rawStock = String(req.query.inStock).trim().toLowerCase();
    if (rawStock === 'true') filter.inStock = true;
    else if (rawStock === 'false') filter.inStock = false;
    else errors.inStock = 'inStock query parameter must be true or false.';
  }

  if (Object.keys(errors).length > 0) {
    return sendProblem(res, {
      status: 422,
      title: 'Invalid query parameters',
      detail: 'Please check the menu filter query parameters.',
      errors,
      requestId: req.requestId
    });
  }

  if (typeof req.query.q === 'string' && req.query.q.trim() !== '') {
    const safePattern = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    filter.$or = [{ name: safePattern }, { description: safePattern }];
  }

  const docs = await MenuItem.find(filter).sort({ _id: 1 });
  res.json({ data: docs.map(toApiMenu) });
});

app.get('/api/menu/:id', async (req, res) => {
  if (!ensureValidId(req.params.id, res, req.requestId, 'menu')) return;
  const doc = await MenuItem.findById(req.params.id);
  if (!doc) {
    return sendProblem(res, {
      status: 404,
      title: 'Menu item not found',
      detail: `Menu item "${req.params.id}" does not exist.`,
      requestId: req.requestId
    });
  }
  res.json({ data: toApiMenu(doc) });
});

app.post('/api/menu', async (req, res) => {
  if (!isPlainObject(req.body)) {
    return sendProblem(res, {
      status: 422,
      title: 'Invalid menu input',
      detail: 'Request body must be a JSON object.',
      requestId: req.requestId
    });
  }

  const { name, category, price, description, badge, image, inStock } = req.body;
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

  let cleanInStock = true;
  if (inStock !== undefined) {
    if (typeof inStock !== 'boolean') {
      errors.inStock = 'inStock must be a boolean.';
    } else {
      cleanInStock = inStock;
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
      badge: cleanBadge,
      inStock: cleanInStock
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

app.patch('/api/menu/:id', async (req, res) => {
  if (!ensureValidId(req.params.id, res, req.requestId, 'menu')) return;
  if (!isPlainObject(req.body)) {
    return sendProblem(res, {
      status: 422,
      title: 'Invalid menu update',
      detail: 'Request body must be a JSON object.',
      requestId: req.requestId
    });
  }

  const body = req.body;
  const has = key => Object.prototype.hasOwnProperty.call(body, key);
  const updates = {};
  const errors = {};

  if (has('name')) {
    const cleanName = typeof body.name === 'string' ? body.name.trim() : '';
    if (cleanName.length < 3) {
      errors.name = 'Menu name must be at least 3 characters.';
    } else {
      updates.name = cleanName;
      updates.nameKey = cleanName.toLocaleLowerCase();
    }
  }

  if (has('category')) {
    if (!ALLOWED_CATEGORIES.includes(body.category)) {
      errors.category = `Category must be one of: ${ALLOWED_CATEGORIES.join(', ')}.`;
    } else {
      updates.category = body.category;
    }
  }

  if (has('price')) {
    const numPrice = parseNumericInput(body.price);
    if (!Number.isFinite(numPrice) || numPrice < 1) {
      errors.price = 'Price must be a valid number of at least 1.';
    } else {
      updates.price = numPrice;
    }
  }

  if (has('description')) {
    const cleanDesc = typeof body.description === 'string' ? body.description.trim() : '';
    if (!cleanDesc) {
      errors.description = 'Description cannot be empty.';
    } else {
      updates.description = cleanDesc;
    }
  }

  if (has('badge')) {
    const cleanBadge = typeof body.badge === 'string' ? body.badge.trim() : '';
    if (!cleanBadge) {
      errors.badge = 'Badge must be a non-empty string.';
    } else {
      updates.badge = cleanBadge;
    }
  }

  if (has('image')) {
    if (body.image === null) {
      updates.image = '';
    } else if (typeof body.image !== 'string') {
      errors.image = 'Image URL must be a string.';
    } else {
      const cleanImage = body.image.trim();
      if (cleanImage !== '' && !isValidImageUrl(cleanImage)) {
        errors.image = 'Image URL must start with http:// or https://.';
      } else {
        updates.image = cleanImage;
      }
    }
  }

  if (has('inStock')) {
    if (typeof body.inStock !== 'boolean') {
      errors.inStock = 'inStock must be a boolean.';
    } else {
      updates.inStock = body.inStock;
    }
  }

  if (Object.keys(errors).length > 0) {
    return sendProblem(res, {
      status: 422,
      title: 'Invalid menu update',
      detail: 'Please fix the invalid menu fields and try again.',
      errors,
      requestId: req.requestId
    });
  }

  if (Object.keys(updates).length === 0) {
    return sendProblem(res, {
      status: 422,
      title: 'No valid update fields',
      detail: 'Provide at least one updatable field (name, category, price, description, badge, image, inStock).',
      requestId: req.requestId
    });
  }

  try {
    const doc = await MenuItem.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    );
    if (!doc) {
      return sendProblem(res, {
        status: 404,
        title: 'Menu item not found',
        detail: `Menu item "${req.params.id}" does not exist.`,
        requestId: req.requestId
      });
    }
    res.json({ data: toApiMenu(doc) });
  } catch (err) {
    if (err?.code === 11000) {
      return sendProblem(res, {
        status: 409,
        title: 'Duplicate menu name',
        detail: `A menu item named "${updates.name}" already exists.`,
        requestId: req.requestId
      });
    }
    throw err;
  }
});

app.delete('/api/menu/:id', async (req, res) => {
  if (!ensureValidId(req.params.id, res, req.requestId, 'menu')) return;
  const doc = await MenuItem.findByIdAndDelete(req.params.id);
  if (!doc) {
    return sendProblem(res, {
      status: 404,
      title: 'Menu item not found',
      detail: `Menu item "${req.params.id}" does not exist.`,
      requestId: req.requestId
    });
  }
  res.json({
    data: {
      id: String(doc._id),
      name: doc.name,
      deleted: true
    }
  });
});

// ---------------- ORDER ENDPOINTS ----------------

app.get('/api/orders', async (req, res) => {
  const filter = {};
  const errors = {};
  let limit = 10;

  if (req.query.status !== undefined && String(req.query.status).trim() !== '') {
    const status = String(req.query.status).trim().toLowerCase();
    if (!ALLOWED_ORDER_STATUSES.includes(status)) {
      errors.status = `Status must be one of: ${ALLOWED_ORDER_STATUSES.join(', ')}.`;
    } else {
      filter.status = status;
    }
  }

  if (req.query.limit !== undefined && String(req.query.limit).trim() !== '') {
    const parsedLimit = Number(req.query.limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 50) {
      errors.limit = 'limit must be an integer between 1 and 50.';
    } else {
      limit = parsedLimit;
    }
  }

  if (Object.keys(errors).length > 0) {
    return sendProblem(res, {
      status: 422,
      title: 'Invalid query parameters',
      detail: 'Please check the order query parameters.',
      errors,
      requestId: req.requestId
    });
  }

  const docs = await Order.find(filter).sort({ createdAt: -1 }).limit(limit);
  res.json({ data: docs.map(toApiOrder) });
});

app.get('/api/orders/:id', async (req, res) => {
  if (!ensureValidId(req.params.id, res, req.requestId, 'order')) return;
  const doc = await Order.findById(req.params.id);
  if (!doc) {
    return sendProblem(res, {
      status: 404,
      title: 'Order not found',
      detail: `Order "${req.params.id}" does not exist.`,
      requestId: req.requestId
    });
  }
  res.json({ data: toApiOrder(doc) });
});

app.post('/api/orders', async (req, res) => {
  if (!isPlainObject(req.body)) {
    return sendProblem(res, {
      status: 422,
      title: 'Invalid order data',
      detail: 'Request body must be a JSON object.',
      requestId: req.requestId
    });
  }

  const { customerName, pickupNote, items } = req.body;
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

      if (!isValidObjectIdHex(id)) {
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

app.patch('/api/orders/:id', async (req, res) => {
  if (!ensureValidId(req.params.id, res, req.requestId, 'order')) return;
  if (!isPlainObject(req.body)) {
    return sendProblem(res, {
      status: 422,
      title: 'Invalid order update',
      detail: 'Request body must be a JSON object.',
      requestId: req.requestId
    });
  }

  const body = req.body;
  const has = key => Object.prototype.hasOwnProperty.call(body, key);
  const updates = {};
  const errors = {};

  if (has('status')) {
    if (!ALLOWED_ORDER_STATUSES.includes(body.status)) {
      errors.status = `Status must be one of: ${ALLOWED_ORDER_STATUSES.join(', ')}.`;
    } else {
      updates.status = body.status;
    }
  }

  if (has('pickupNote')) {
    if (!ALLOWED_PICKUP_NOTES.includes(body.pickupNote)) {
      errors.pickupNote = `Pickup option must be one of: ${ALLOWED_PICKUP_NOTES.join(', ')}.`;
    } else {
      updates.pickupNote = body.pickupNote;
    }
  }

  if (Object.keys(errors).length > 0) {
    return sendProblem(res, {
      status: 422,
      title: 'Invalid order update',
      detail: 'Please fix the invalid order fields and try again.',
      errors,
      requestId: req.requestId
    });
  }

  if (Object.keys(updates).length === 0) {
    return sendProblem(res, {
      status: 422,
      title: 'No valid update fields',
      detail: 'Provide at least one updatable field (status, pickupNote).',
      requestId: req.requestId
    });
  }

  const doc = await Order.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  );
  if (!doc) {
    return sendProblem(res, {
      status: 404,
      title: 'Order not found',
      detail: `Order "${req.params.id}" does not exist.`,
      requestId: req.requestId
    });
  }
  res.json({ data: toApiOrder(doc) });
});

app.delete('/api/orders/:id', async (req, res) => {
  if (!ensureValidId(req.params.id, res, req.requestId, 'order')) return;
  const doc = await Order.findByIdAndDelete(req.params.id);
  if (!doc) {
    return sendProblem(res, {
      status: 404,
      title: 'Order not found',
      detail: `Order "${req.params.id}" does not exist.`,
      requestId: req.requestId
    });
  }
  res.json({
    data: {
      id: String(doc._id),
      deleted: true
    }
  });
});

// ---------------- ERROR HANDLERS ----------------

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