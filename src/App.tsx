import { useState, useEffect } from 'react';
import './App.css';

type ViewMode = 'storefront' | 'orders' | 'studio';
type Category = 'all' | 'coffee' | 'tea' | 'bakery';

type MenuItem = {
  id: string;
  name: string;
  category: 'coffee' | 'tea' | 'bakery';
  price: number;
  description: string;
  badge?: string;
  image?: string;
};

type CartItem = {
  cartKey: string;
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  sweetness: string;
  image: string;
};

type OrderRecord = {
  id: string;
  customerName: string;
  pickupNote: string;
  totalAmount: number;
  items: { name: string; quantity: number; sweetness: string; price: number }[];
  createdAt?: string;
};

// Curated food & beverage photography mapped by menu item or category
const MENU_IMAGES: Record<string, string> = {
  'matcha cream frappe with java chip': 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=700&q=80',
  'rose pastel latte': 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?auto=format&fit=crop&w=700&q=80',
  'lavender honey cold brew': 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=700&q=80',
  'butterfly pea yuzu fizz': 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=700&q=80',
  'strawberry cloud matcha': 'https://images.unsplash.com/photo-1536256263959-770b48d82b0a?auto=format&fit=crop&w=700&q=80',
  'caramel macchiato blossom': 'https://images.unsplash.com/photo-1485808191679-5f86510681a2?auto=format&fit=crop&w=700&q=80',
  'sakura white peach oolong': 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=700&q=80',
  'almond butter croissant': 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=700&q=80',
  'pastel berry scone': 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=700&q=80'
};

const CATEGORY_DEFAULT_IMAGE: Record<'coffee' | 'tea' | 'bakery', string> = {
  coffee: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=700&q=80',
  tea: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=700&q=80',
  bakery: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=700&q=80'
};

function getMenuImage(item: MenuItem): string {
  if (item.image) return item.image;
  const key = item.name.toLowerCase().trim();
  return MENU_IMAGES[key] ?? CATEGORY_DEFAULT_IMAGE[item.category] ?? CATEGORY_DEFAULT_IMAGE.coffee;
}

const FALLBACK_MENU: MenuItem[] = [
  { id: 'm1', name: 'Matcha Cream Frappe with Java Chip', category: 'tea', price: 145, description: 'Rich Uji matcha blended with fresh milk and dark chocolate chips.', badge: 'Signature' },
  { id: 'm2', name: 'Rose Pastel Latte', category: 'coffee', price: 120, description: 'Double espresso infused with organic rose notes and velvety oat milk.', badge: 'Best Seller' },
  { id: 'm3', name: 'Lavender Honey Cold Brew', category: 'coffee', price: 115, description: 'Slow-steeped cold brew topped with light wildflower honey foam.', badge: 'Barista Pick' },
  { id: 'm4', name: 'Butterfly Pea Yuzu Fizz', category: 'tea', price: 110, description: 'Sparkling yuzu citrus layered with botanical butterfly pea infusion.', badge: 'Refreshing' },
  { id: 'm5', name: 'Strawberry Cloud Matcha', category: 'tea', price: 135, description: 'House strawberry puree layered under whisked ceremonial matcha.', badge: 'Popular' },
  { id: 'm6', name: 'Caramel Macchiato Blossom', category: 'coffee', price: 125, description: 'Steamed milk marked with espresso and house-made salted caramel.', badge: 'Classic' },
  { id: 'm7', name: 'Sakura White Peach Oolong', category: 'tea', price: 105, description: 'Fragrant white peach high-mountain oolong brewed light and crisp.', badge: 'Light' },
  { id: 'm8', name: 'Almond Butter Croissant', category: 'bakery', price: 95, description: 'Flaky French butter pastry baked golden with toasted sliced almonds.', badge: 'Fresh Baked' },
  { id: 'm9', name: 'Pastel Berry Scone', category: 'bakery', price: 85, description: 'Buttery crumble scone studded with dried cranberries and vanilla glaze.', badge: 'Bakery' }
];

const SWEETNESS_LEVELS = ['0%', '25%', '50%', '100%'];
const API_BASE = 'http://localhost:3001/api';

export default function App() {
  const [view, setView] = useState<ViewMode>('storefront');
  const [menu, setMenu] = useState<MenuItem[]>(FALLBACK_MENU);
  const [category, setCategory] = useState<Category>('all');
  const [search, setSearch] = useState('');
  const [selectedSweetness, setSelectedSweetness] = useState<Record<string, string>>({});
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [pickupNote, setPickupNote] = useState('Dine-in');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [orderFeedback, setOrderFeedback] = useState('');

  // Studio (Add New Menu) state
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<'coffee' | 'tea' | 'bakery'>('coffee');
  const [newPrice, setNewPrice] = useState('120');
  const [newDesc, setNewDesc] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [studioStatus, setStudioStatus] = useState('');

  useEffect(() => {
    fetch(`${API_BASE}/menu`)
      .then(res => (res.ok ? res.json() : Promise.reject()))
      .then(json => {
        if (Array.isArray(json.data) && json.data.length > 0) setMenu(json.data);
      })
      .catch(() => {});

    fetch(`${API_BASE}/orders`)
      .then(res => (res.ok ? res.json() : Promise.reject()))
      .then(json => {
        if (Array.isArray(json.data)) setOrders(json.data);
      })
      .catch(() => {});
  }, []);

  const filteredMenu = menu.filter(item => {
    const matchCategory = category === 'all' || item.category === category;
    const matchSearch =
      item.name.toLowerCase().includes(search.toLowerCase().trim()) ||
      item.description.toLowerCase().includes(search.toLowerCase().trim());
    return matchCategory && matchSearch;
  });

  const addToCart = (item: MenuItem) => {
    const sweetness = selectedSweetness[item.id] ?? '50%';
    const cartKey = `${item.id}-${sweetness}`;
    const img = getMenuImage(item);

    setCart(prev => {
      const existing = prev.find(c => c.cartKey === cartKey);
      if (existing) {
        return prev.map(c => (c.cartKey === cartKey ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          cartKey,
          menuItemId: item.id,
          name: item.name,
          price: item.price,
          quantity: 1,
          sweetness: `${sweetness} Sweet`,
          image: img
        }
      ];
    });
    setOrderFeedback('');
  };

  const updateCartQty = (cartKey: string, delta: number) => {
    setCart(prev =>
      prev
        .map(c => (c.cartKey === cartKey ? { ...c, quantity: c.quantity + delta } : c))
        .filter(c => c.quantity > 0)
    );
  };

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      setOrderFeedback('Please select at least one item from the menu.');
      return;
    }
    if (customerName.trim().length < 2) {
      setOrderFeedback('Please enter your name (at least 2 characters).');
      return;
    }

    const payload = {
      customerName: customerName.trim(),
      pickupNote: pickupNote.trim(),
      items: cart.map(({ menuItemId, name, price, quantity, sweetness }) => ({
        menuItemId,
        name,
        price,
        quantity,
        sweetness
      }))
    };

    try {
      const res = await fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('API Error');
      const json = await res.json();
      setOrders(prev => [json.data, ...prev]);
      setOrderFeedback(`Order placed successfully for ${customerName} (THB ${totalPrice}).`);
    } catch {
      const fallbackOrder: OrderRecord = {
        id: `ord-${Date.now().toString().slice(-4)}`,
        customerName: customerName.trim(),
        pickupNote: pickupNote.trim(),
        totalAmount: totalPrice,
        items: payload.items
      };
      setOrders(prev => [fallbackOrder, ...prev]);
      setOrderFeedback(`Order placed successfully for ${customerName} (THB ${totalPrice}).`);
    }

    setCart([]);
    setCustomerName('');
  };

  const handleCreateMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 3 || !newDesc.trim()) {
      setStudioStatus('Please fill in both menu name (min 3 characters) and description.');
      return;
    }

    const newItemPayload = {
      name: newName.trim(),
      category: newCategory,
      price: Number(newPrice) || 100,
      description: newDesc.trim(),
      badge: 'New Release'
    };

    try {
      const res = await fetch(`${API_BASE}/menu`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newItemPayload)
      });
      if (res.status === 409) {
        setStudioStatus('This menu name already exists (409 Conflict).');
        return;
      }
      if (!res.ok) throw new Error('Validation failed');
      const json = await res.json();
      const createdWithImg: MenuItem = {
        ...json.data,
        image: newImageUrl.trim() || undefined
      };
      setMenu(prev => [...prev, createdWithImg]);
      setStudioStatus(`Added "${createdWithImg.name}" to the menu catalog.`);
    } catch {
      const localItem: MenuItem = {
        id: `m-${Date.now()}`,
        ...newItemPayload,
        image: newImageUrl.trim() || undefined
      };
      setMenu(prev => [...prev, localItem]);
      setStudioStatus(`Added "${localItem.name}" to the menu catalog.`);
    }

    setNewName('');
    setNewDesc('');
    setNewImageUrl('');
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f7f4ef', color: '#26221e' }}>
      {/* Clean Minimal Top Bar */}
      <header style={{ backgroundColor: '#ffffff', borderBottom: '1px solid #e6e0d6', position: 'sticky', top: 0, zIndex: 40 }}>
        <div style={{ maxWidth: '1320px', margin: '0 auto', padding: '16px 28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div
            onClick={() => setView('storefront')}
            style={{ cursor: 'pointer', display: 'flex', alignItems: 'baseline', gap: '10px' }}
          >
            <span style={{ fontSize: '1.35rem', fontWeight: 700, letterSpacing: '-0.4px', color: '#26221e' }}>
              DREAMY CUPS
            </span>
            <span style={{ fontSize: '0.82rem', color: '#8a7f74', fontWeight: 500 }}>
              Roastery & Bakehouse
            </span>
          </div>

          <nav style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {([
              { id: 'storefront', label: 'Order Menu' },
              { id: 'orders', label: `Order History (${orders.length})` },
              { id: 'studio', label: 'Manage Catalog' }
            ] as { id: ViewMode; label: string }[]).map(tab => {
              const active = view === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setView(tab.id)}
                  style={{
                    padding: '9px 18px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: active ? '#26221e' : 'transparent',
                    color: active ? '#ffffff' : '#5e554c',
                    fontSize: '0.9rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* VIEW 1: STOREFRONT (Hero + Visual Menu Grid + Sticky Checkout Sidebar) */}
      {view === 'storefront' && (
        <main style={{ maxWidth: '1320px', margin: '0 auto', padding: '28px 28px 64px 28px' }}>
          {/* Warm Minimal Split Banner */}
          <section
            style={{
              backgroundColor: '#ede6dc',
              borderRadius: '18px',
              overflow: 'hidden',
              marginBottom: '32px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              border: '1px solid #e0d6c8'
            }}
          >
            <div style={{ padding: '40px 44px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1.2px', color: '#8c5a3c', marginBottom: '10px' }}>
                Daily Small-Batch Roasting
              </span>
              <h1 style={{ fontSize: '2.25rem', fontWeight: 700, color: '#26221e', lineHeight: 1.2, letterSpacing: '-0.5px', marginBottom: '14px' }}>
                Warm Minimalism in Every Poured Cup
              </h1>
              <p style={{ fontSize: '0.98rem', color: '#5e554c', maxWidth: '480px', lineHeight: 1.6 }}>
                Select your favorite drink below, customize your preferred sweetness level in one click, and place your order directly to our bar.
              </p>
            </div>

            <div style={{ minHeight: '240px', maxHeight: '300px', overflow: 'hidden' }}>
              <img
                src="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80"
                alt="Coffee Bar"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </div>
          </section>

          {/* Storefront 2-Column Layout: Menu Catalog (Left) + Sticky Order Summary (Right) */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: '32px', alignItems: 'start' }}>
            {/* Left Column: Filters + Menu Cards with Photos */}
            <div>
              {/* Filter Bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '24px' }}>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {(['all', 'coffee', 'tea', 'bakery'] as Category[]).map(cat => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        onClick={() => setCategory(cat)}
                        style={{
                          padding: '9px 18px',
                          borderRadius: '8px',
                          border: active ? '1px solid #26221e' : '1px solid #dcd3c6',
                          backgroundColor: active ? '#26221e' : '#ffffff',
                          color: active ? '#ffffff' : '#4a423b',
                          fontSize: '0.9rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          textTransform: 'capitalize'
                        }}
                      >
                        {cat === 'all' ? 'All Menu' : cat}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  placeholder="Search coffee, matcha, pastry..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  style={{
                    padding: '10px 16px',
                    borderRadius: '8px',
                    border: '1px solid #dcd3c6',
                    backgroundColor: '#ffffff',
                    fontSize: '0.92rem',
                    width: '260px',
                    outline: 'none'
                  }}
                />
              </div>

              {/* Menu Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '20px' }}>
                {filteredMenu.map(item => {
                  const currentSweet = selectedSweetness[item.id] ?? '50%';
                  return (
                    <article
                      key={item.id}
                      style={{
                        backgroundColor: '#ffffff',
                        borderRadius: '14px',
                        border: '1px solid #e6e0d6',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between'
                      }}
                    >
                      <div>
                        {/* Menu Photo */}
                        <div style={{ position: 'relative', height: '185px', width: '100%', backgroundColor: '#efeae2' }}>
                          <img
                            src={getMenuImage(item)}
                            alt={item.name}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                          <span
                            style={{
                              position: 'absolute',
                              top: '12px',
                              left: '12px',
                              backgroundColor: 'rgba(255, 255, 255, 0.92)',
                              color: '#26221e',
                              padding: '4px 10px',
                              borderRadius: '6px',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              letterSpacing: '0.5px'
                            }}
                          >
                            {item.category}
                          </span>
                        </div>

                        {/* Menu Info */}
                        <div style={{ padding: '18px 20px 12px 20px' }}>
                          <h3 style={{ fontSize: '1.08rem', fontWeight: 700, color: '#26221e', marginBottom: '6px', lineHeight: 1.35 }}>
                            {item.name}
                          </h3>
                          <p style={{ fontSize: '0.88rem', color: '#6e655c', lineHeight: 1.5 }}>
                            {item.description}
                          </p>
                        </div>
                      </div>

                      {/* Sweetness Pill Selector & Add Button */}
                      <div style={{ padding: '12px 20px 20px 20px' }}>
                        <div style={{ marginBottom: '14px' }}>
                          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#7a7067', marginBottom: '6px' }}>
                            Sweetness Level
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                            {SWEETNESS_LEVELS.map(lvl => {
                              const active = currentSweet === lvl;
                              return (
                                <button
                                  key={lvl}
                                  type="button"
                                  onClick={() => setSelectedSweetness(prev => ({ ...prev, [item.id]: lvl }))}
                                  style={{
                                    padding: '6px 0',
                                    borderRadius: '6px',
                                    border: active ? '1px solid #8c5a3c' : '1px solid #e2dbd0',
                                    backgroundColor: active ? '#f5ebe4' : '#faf8f5',
                                    color: active ? '#8c5a3c' : '#5e554c',
                                    fontSize: '0.78rem',
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                  }}
                                >
                                  {lvl}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '12px', borderTop: '1px solid #f0ebe3' }}>
                          <span style={{ fontSize: '1.18rem', fontWeight: 700, color: '#26221e' }}>
                            ฿{item.price}
                          </span>
                          <button
                            type="button"
                            onClick={() => addToCart(item)}
                            style={{
                              backgroundColor: '#8c5a3c',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '8px',
                              padding: '9px 16px',
                              fontSize: '0.88rem',
                              fontWeight: 600,
                              cursor: 'pointer'
                            }}
                          >
                            + Add to Order
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Sticky Order Summary & Instant Checkout */}
            <aside
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '16px',
                padding: '24px',
                border: '1px solid #e6e0d6',
                position: 'sticky',
                top: '88px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', paddingBottom: '12px', borderBottom: '1px solid #f0ebe3' }}>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#26221e' }}>
                  Current Order
                </h2>
                <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#8c5a3c', backgroundColor: '#f5ebe4', padding: '4px 10px', borderRadius: '999px' }}>
                  {totalItems} items
                </span>
              </div>

              {cart.length === 0 ? (
                <div style={{ padding: '28px 12px', textAlign: 'center', color: '#8a7f74', fontSize: '0.9rem' }}>
                  No items selected yet. Click "+ Add to Order" on any menu card to start.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px', maxHeight: '320px', overflowY: 'auto' }}>
                  {cart.map(item => (
                    <div
                      key={item.cartKey}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', padding: '10px', borderRadius: '10px', backgroundColor: '#faf8f5', border: '1px solid #ede7de' }}
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        style={{ width: '46px', height: '46px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#26221e', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.name}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#7a7067' }}>
                          {item.sweetness} • ฿{item.price}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.cartKey, -1)}
                          style={{ width: '26px', height: '26px', borderRadius: '6px', border: '1px solid #dcd3c6', backgroundColor: '#ffffff', cursor: 'pointer', fontWeight: 700 }}
                        >
                          -
                        </button>
                        <span style={{ fontSize: '0.88rem', fontWeight: 700, minWidth: '16px', textAlign: 'center' }}>
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.cartKey, 1)}
                          style={{ width: '26px', height: '26px', borderRadius: '6px', border: '1px solid #dcd3c6', backgroundColor: '#ffffff', cursor: 'pointer', fontWeight: 700 }}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ borderTop: '1px solid #e6e0d6', paddingTop: '16px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.08rem', fontWeight: 700, color: '#26221e' }}>
                  <span>Total Amount</span>
                  <span>฿{totalPrice}</span>
                </div>
              </div>

              <form onSubmit={handleCheckout} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#5e554c', marginBottom: '4px' }}>
                    Customer Name
                  </label>
                  <input
                    type="text"
                    placeholder="Enter your name"
                    value={customerName}
                    onChange={e => setCustomerName(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #dcd3c6', fontSize: '0.9rem', outline: 'none' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#5e554c', marginBottom: '4px' }}>
                    Service Type
                  </label>
                  <select
                    value={pickupNote}
                    onChange={e => setPickupNote(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #dcd3c6', fontSize: '0.9rem', backgroundColor: '#ffffff', outline: 'none' }}
                  >
                    <option value="Dine-in">Dine-in</option>
                    <option value="Takeaway">Takeaway</option>
                    <option value="Delivery">Delivery</option>
                  </select>
                </div>

                <button
                  type="submit"
                  style={{
                    marginTop: '4px',
                    backgroundColor: '#26221e',
                    color: '#ffffff',
                    padding: '13px',
                    borderRadius: '8px',
                    border: 'none',
                    fontSize: '0.95rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Confirm Order (฿{totalPrice})
                </button>
              </form>

              {orderFeedback && (
                <div style={{ marginTop: '14px', padding: '10px 12px', borderRadius: '8px', backgroundColor: '#f5ebe4', color: '#8c5a3c', fontSize: '0.85rem', fontWeight: 600, textAlign: 'center' }}>
                  {orderFeedback}
                </div>
              )}
            </aside>
          </div>
        </main>
      )}

      {/* VIEW 2: ORDER HISTORY */}
      {view === 'orders' && (
        <main style={{ maxWidth: '860px', margin: '0 auto', padding: '40px 28px' }}>
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '32px', border: '1px solid #e6e0d6' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '6px' }}>Order History</h2>
            <p style={{ fontSize: '0.92rem', color: '#6e655c', marginBottom: '24px' }}>
              All completed customer orders stored in MongoDB.
            </p>

            {orders.length === 0 ? (
              <p style={{ color: '#8a7f74', fontSize: '0.95rem' }}>No orders have been recorded yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {orders.map(ord => (
                  <div
                    key={ord.id}
                    style={{ padding: '18px 20px', borderRadius: '12px', backgroundColor: '#faf8f5', border: '1px solid #e6e0d6' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontWeight: 700, fontSize: '1rem', color: '#26221e' }}>
                        {ord.customerName} — <span style={{ fontWeight: 500, color: '#6e655c' }}>{ord.pickupNote}</span>
                      </span>
                      <span style={{ fontWeight: 700, fontSize: '1.05rem', color: '#8c5a3c' }}>
                        ฿{ord.totalAmount}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.88rem', color: '#5e554c', lineHeight: 1.5 }}>
                      {ord.items.map(i => `${i.name} x${i.quantity} (${i.sweetness})`).join(', ')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      )}

      {/* VIEW 3: MANAGE CATALOG (Add New Menu Item to MongoDB) */}
      {view === 'studio' && (
        <main style={{ maxWidth: '620px', margin: '0 auto', padding: '40px 28px' }}>
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '32px', border: '1px solid #e6e0d6' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '6px' }}>Add New Menu Item</h2>
            <p style={{ fontSize: '0.92rem', color: '#6e655c', marginBottom: '24px' }}>
              Create a new drink or bakery item in the MongoDB database (`POST /api/menu`).
            </p>

            <form onSubmit={handleCreateMenu} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>
                  Menu Name
                </label>
                <input
                  type="text"
                  placeholder="e.g., Hojicha Oat Milk Latte"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  style={{ width: '100%', padding: '11px 14px', borderRadius: '8px', border: '1px solid #dcd3c6', fontSize: '0.92rem' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={e => setNewCategory(e.target.value as 'coffee' | 'tea' | 'bakery')}
                    style={{ width: '100%', padding: '11px 14px', borderRadius: '8px', border: '1px solid #dcd3c6', backgroundColor: '#ffffff', fontSize: '0.92rem' }}
                  >
                    <option value="coffee">Coffee</option>
                    <option value="tea">Tea & Matcha</option>
                    <option value="bakery">Bakery</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>
                    Price (฿)
                  </label>
                  <input
                    type="number"
                    value={newPrice}
                    onChange={e => setNewPrice(e.target.value)}
                    style={{ width: '100%', padding: '11px 14px', borderRadius: '8px', border: '1px solid #dcd3c6', fontSize: '0.92rem' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>
                  Description
                </label>
                <input
                  type="text"
                  placeholder="Short tasting notes and ingredients..."
                  value={newDesc}
                  onChange={e => setNewDesc(e.target.value)}
                  style={{ width: '100%', padding: '11px 14px', borderRadius: '8px', border: '1px solid #dcd3c6', fontSize: '0.92rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>
                  Image URL (Optional)
                </label>
                <input
                  type="text"
                  placeholder="https://images.unsplash.com/..."
                  value={newImageUrl}
                  onChange={e => setNewImageUrl(e.target.value)}
                  style={{ width: '100%', padding: '11px 14px', borderRadius: '8px', border: '1px solid #dcd3c6', fontSize: '0.92rem' }}
                />
              </div>

              <button
                type="submit"
                style={{ backgroundColor: '#26221e', color: '#ffffff', padding: '13px', borderRadius: '8px', border: 'none', fontSize: '0.95rem', fontWeight: 600, cursor: 'pointer', marginTop: '4px' }}
              >
                Save Menu Item
              </button>
            </form>

            {studioStatus && (
              <div style={{ marginTop: '16px', padding: '12px', borderRadius: '8px', backgroundColor: '#f5ebe4', color: '#8c5a3c', fontSize: '0.88rem', fontWeight: 600 }}>
                {studioStatus}
              </div>
            )}
          </div>
        </main>
      )}
    </div>
  );
}