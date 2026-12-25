import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { app } from '../src/app.js';
import { MenuItem } from '../src/models/MenuItem.js';
import { Order } from '../src/models/Order.js';

function getTestMongoUri() {
  if (process.env.TEST_MONGODB_URI) return process.env.TEST_MONGODB_URI;
  const base = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27018/dreamy_cups';
  const parsed = new URL(base);
  const dbName = parsed.pathname.replace(/^\//, '') || 'dreamy_cups';
  parsed.pathname = dbName.endsWith('_test') ? `/${dbName}` : `/${dbName}_test`;
  return parsed.toString();
}

function assertTestDatabase() {
  if (!mongoose.connection.name.endsWith('_test')) {
    throw new Error(
      `Refusing to wipe non-test database "${mongoose.connection.name}". Name must end with "_test".`
    );
  }
}

let server;
let baseUrl;

const jsonRequest = (path, { method = 'GET', body } = {}) =>
  fetch(`${baseUrl}${path}`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

const seedMenu = (overrides = {}) =>
  jsonRequest('/api/menu', {
    method: 'POST',
    body: {
      name: 'Matcha Latte',
      category: 'tea',
      price: 145,
      description: 'Ceremonial Uji matcha with steamed oat milk.',
      image: 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7',
      ...overrides
    }
  });

describe('Dreamy Cups API Integration Tests', () => {
  before(async () => {
    await mongoose.connect(getTestMongoUri(), { serverSelectionTimeoutMS: 5000 });
    assertTestDatabase();
    await MenuItem.init();

    server = app.listen(0);
    await new Promise(resolve => server.once('listening', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(async () => {
    assertTestDatabase();
    await MenuItem.deleteMany({});
    await Order.deleteMany({});
  });

  after(async () => {
    if (server) {
      await new Promise((resolve, reject) =>
        server.close(err => (err ? reject(err) : resolve()))
      );
    }
    if (mongoose.connection.readyState === 1) {
      assertTestDatabase();
      await MenuItem.deleteMany({});
      await Order.deleteMany({});
      await mongoose.disconnect();
    }
  });

  it('1. GET /api/health returns 200 ok with X-Request-Id header', async () => {
    const res = await jsonRequest('/api/health');
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'connected');
    assert.ok(res.headers.get('x-request-id'));
  });

  it('2. POST & GET /api/menu create items, persist image, and support safe filtering', async () => {
    const createTea = await seedMenu();
    assert.equal(createTea.status, 201);
    const tea = (await createTea.json()).data;
    assert.equal(tea.image, 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7');

    const createCoffee = await seedMenu({
      name: 'Rose Espresso',
      category: 'coffee',
      price: 120,
      description: 'Double shot espresso with organic rose.'
    });
    assert.equal(createCoffee.status, 201);

    const allRes = await jsonRequest('/api/menu');
    assert.equal(allRes.status, 200);
    assert.equal((await allRes.json()).data.length, 2);

    const filteredCat = await jsonRequest('/api/menu?category=tea');
    const catBody = await filteredCat.json();
    assert.equal(filteredCat.status, 200);
    assert.equal(catBody.data.length, 1);
    assert.equal(catBody.data[0].name, 'Matcha Latte');

    const filteredSearch = await jsonRequest('/api/menu?q=espresso');
    assert.equal((await filteredSearch.json()).data.length, 1);

    // Regex special characters must not trigger a 500 error
    const regexRes = await jsonRequest('/api/menu?q=.*%2B(');
    assert.equal(regexRes.status, 200);
    assert.equal((await regexRes.json()).data.length, 0);

    const badCat = await jsonRequest('/api/menu?category=invalid');
    assert.equal(badCat.status, 422);
  });

  it('3. POST /api/menu rejects invalid fields and unsafe image protocols with 422', async () => {
    const res = await jsonRequest('/api/menu', {
      method: 'POST',
      body: {
        name: 'Ab',
        category: 'soda',
        price: 0.5,
        description: '',
        image: 'javascript:alert(1)'
      }
    });
    const body = await res.json();

    assert.equal(res.status, 422);
    assert.match(res.headers.get('content-type') ?? '', /application\/problem\+json/);
    assert.ok(body.errors.name);
    assert.ok(body.errors.category);
    assert.ok(body.errors.price);
    assert.ok(body.errors.description);
    assert.ok(body.errors.image);
  });

  it('4. POST /api/menu rejects duplicate menu names case-insensitively with 409', async () => {
    assert.equal((await seedMenu({ name: 'Honey Cold Brew' })).status, 201);
    const dupRes = await seedMenu({ name: 'honey cold brew' });
    assert.equal(dupRes.status, 409);
  });

  it('5. GET /api/menu/:id handles valid, malformed, and nonexistent IDs', async () => {
    const created = (await (await seedMenu()).json()).data;

    const okRes = await jsonRequest(`/api/menu/${created.id}`);
    assert.equal(okRes.status, 200);
    assert.equal((await okRes.json()).data.id, created.id);

    const badRes = await jsonRequest('/api/menu/not-an-id');
    assert.equal(badRes.status, 400);

    const missingId = new mongoose.Types.ObjectId().toString();
    const missingRes = await jsonRequest(`/api/menu/${missingId}`);
    assert.equal(missingRes.status, 404);
  });

  it('6. PATCH /api/menu/:id updates fields, toggles stock, and validates conflicts/errors', async () => {
    const first = (await (await seedMenu({ name: 'Matcha Latte' })).json()).data;
    await seedMenu({ name: 'Vanilla Latte', category: 'coffee', price: 110 });

    const patchOk = await jsonRequest(`/api/menu/${first.id}`, {
      method: 'PATCH',
      body: { price: 160, inStock: false }
    });
    const patchedBody = await patchOk.json();
    assert.equal(patchOk.status, 200);
    assert.equal(patchedBody.data.price, 160);
    assert.equal(patchedBody.data.inStock, false);

    const emptyPatch = await jsonRequest(`/api/menu/${first.id}`, {
      method: 'PATCH',
      body: {}
    });
    assert.equal(emptyPatch.status, 422);

    const invalidPatch = await jsonRequest(`/api/menu/${first.id}`, {
      method: 'PATCH',
      body: { price: 0, inStock: 'yes' }
    });
    assert.equal(invalidPatch.status, 422);

    const dupPatch = await jsonRequest(`/api/menu/${first.id}`, {
      method: 'PATCH',
      body: { name: 'vanilla latte' }
    });
    assert.equal(dupPatch.status, 409);

    const missingId = new mongoose.Types.ObjectId().toString();
    const missingPatch = await jsonRequest(`/api/menu/${missingId}`, {
      method: 'PATCH',
      body: { price: 99 }
    });
    assert.equal(missingPatch.status, 404);
  });

  it('7. DELETE /api/menu/:id removes a menu item cleanly', async () => {
    const created = (await (await seedMenu()).json()).data;

    const delRes = await jsonRequest(`/api/menu/${created.id}`, { method: 'DELETE' });
    const delBody = await delRes.json();
    assert.equal(delRes.status, 200);
    assert.equal(delBody.data.deleted, true);

    assert.equal((await jsonRequest(`/api/menu/${created.id}`)).status, 404);
    assert.equal((await jsonRequest(`/api/menu/${created.id}`, { method: 'DELETE' })).status, 404);
    assert.equal((await jsonRequest('/api/menu/bad-id', { method: 'DELETE' })).status, 400);
  });

  it('8. POST /api/orders computes authoritative total server-side and defaults status to pending', async () => {
    const item = (await (await seedMenu({ name: 'Matcha Latte', price: 145 })).json()).data;

    const res = await jsonRequest('/api/orders', {
      method: 'POST',
      body: {
        customerName: 'Alice',
        pickupNote: 'Takeaway',
        items: [
          {
            menuItemId: item.id,
            name: 'Forged Name',
            price: 1,
            quantity: 2,
            sweetness: '50%'
          }
        ]
      }
    });
    const body = await res.json();

    assert.equal(res.status, 201);
    assert.equal(body.data.status, 'pending');
    assert.equal(body.data.totalAmount, 290);
    assert.equal(body.data.items[0].name, 'Matcha Latte');
    assert.equal(body.data.items[0].price, 145);
  });

  it('9. POST /api/orders rejects invalid qty/sweetness, missing items, and out-of-stock items', async () => {
    const outOfStock = (await (await seedMenu({ name: 'Sold Out Tea', inStock: false })).json()).data;

    const badOrder = await jsonRequest('/api/orders', {
      method: 'POST',
      body: {
        customerName: 'Bob',
        items: [{ menuItemId: outOfStock.id, quantity: -1, sweetness: '999%' }]
      }
    });
    const badBody = await badOrder.json();
    assert.equal(badOrder.status, 422);
    assert.ok(badBody.errors['items[0].quantity']);
    assert.ok(badBody.errors['items[0].sweetness']);

    const decimalQty = await jsonRequest('/api/orders', {
      method: 'POST',
      body: {
        customerName: 'Bob',
        items: [{ menuItemId: outOfStock.id, quantity: 1.5, sweetness: '50%' }]
      }
    });
    assert.equal(decimalQty.status, 422);

    const oosRes = await jsonRequest('/api/orders', {
      method: 'POST',
      body: {
        customerName: 'Bob',
        items: [{ menuItemId: outOfStock.id, quantity: 1, sweetness: '25%' }]
      }
    });
    assert.equal(oosRes.status, 409);

    const missingId = new mongoose.Types.ObjectId().toString();
    const missingRes = await jsonRequest('/api/orders', {
      method: 'POST',
      body: {
        customerName: 'Bob',
        items: [{ menuItemId: missingId, quantity: 1, sweetness: '0%' }]
      }
    });
    assert.equal(missingRes.status, 404);
  });

  it('10. GET /api/orders filters by status, honors limit, and handles GET /:id', async () => {
    const item = (await (await seedMenu()).json()).data;

    const o1 = (
      await (
        await jsonRequest('/api/orders', {
          method: 'POST',
          body: {
            customerName: 'First',
            items: [{ menuItemId: item.id, quantity: 1, sweetness: '50%' }]
          }
        })
      ).json()
    ).data;

    await jsonRequest('/api/orders', {
      method: 'POST',
      body: {
        customerName: 'Second',
        items: [{ menuItemId: item.id, quantity: 1, sweetness: '100%' }]
      }
    });

    await jsonRequest(`/api/orders/${o1.id}`, {
      method: 'PATCH',
      body: { status: 'completed' }
    });

    const pendingRes = await jsonRequest('/api/orders?status=pending');
    assert.equal((await pendingRes.json()).data.length, 1);

    const completedRes = await jsonRequest('/api/orders?status=completed');
    assert.equal((await completedRes.json()).data.length, 1);

    const limitedRes = await jsonRequest('/api/orders?limit=1');
    assert.equal((await limitedRes.json()).data.length, 1);

    assert.equal((await jsonRequest('/api/orders?limit=999')).status, 422);
    assert.equal((await jsonRequest('/api/orders?status=unknown')).status, 422);

    assert.equal((await jsonRequest(`/api/orders/${o1.id}`)).status, 200);
    assert.equal((await jsonRequest('/api/orders/invalid-id')).status, 400);
    const missingId = new mongoose.Types.ObjectId().toString();
    assert.equal((await jsonRequest(`/api/orders/${missingId}`)).status, 404);
  });

  it('11. PATCH /api/orders/:id updates status/pickupNote and rejects invalid input', async () => {
    const item = (await (await seedMenu()).json()).data;
    const order = (
      await (
        await jsonRequest('/api/orders', {
          method: 'POST',
          body: {
            customerName: 'Cara',
            items: [{ menuItemId: item.id, quantity: 1, sweetness: '0%' }]
          }
        })
      ).json()
    ).data;

    const patchRes = await jsonRequest(`/api/orders/${order.id}`, {
      method: 'PATCH',
      body: { status: 'completed', pickupNote: 'Delivery' }
    });
    const patched = await patchRes.json();
    assert.equal(patchRes.status, 200);
    assert.equal(patched.data.status, 'completed');
    assert.equal(patched.data.pickupNote, 'Delivery');

    assert.equal(
      (await jsonRequest(`/api/orders/${order.id}`, { method: 'PATCH', body: { status: 'shipped' } }))
        .status,
      422
    );
    assert.equal(
      (await jsonRequest(`/api/orders/${order.id}`, { method: 'PATCH', body: {} })).status,
      422
    );

    const missingId = new mongoose.Types.ObjectId().toString();
    assert.equal(
      (await jsonRequest(`/api/orders/${missingId}`, { method: 'PATCH', body: { status: 'cancelled' } }))
        .status,
      404
    );
  });

  it('12. DELETE /api/orders/:id deletes orders; malformed JSON returns 400; unknown route returns 404', async () => {
    const item = (await (await seedMenu()).json()).data;
    const order = (
      await (
        await jsonRequest('/api/orders', {
          method: 'POST',
          body: {
            customerName: 'Dan',
            items: [{ menuItemId: item.id, quantity: 1, sweetness: '25%' }]
          }
        })
      ).json()
    ).data;

    const delRes = await jsonRequest(`/api/orders/${order.id}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);
    assert.equal((await delRes.json()).data.deleted, true);
    assert.equal((await jsonRequest(`/api/orders/${order.id}`)).status, 404);

    const badJsonRes = await fetch(`${baseUrl}/api/menu`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad-json'
    });
    const badJsonBody = await badJsonRes.json();
    assert.equal(badJsonRes.status, 400);
    assert.equal(badJsonBody.title, 'Malformed JSON body');

    const notFoundRes = await jsonRequest('/api/does-not-exist');
    assert.equal(notFoundRes.status, 404);
    assert.match(notFoundRes.headers.get('content-type') ?? '', /application\/problem\+json/);
  });
});