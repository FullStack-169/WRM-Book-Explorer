import { useState, useEffect, useCallback, type FormEvent, type SyntheticEvent } from 'react';
import './App.css';

type ViewMode = 'storefront' | 'orders' | 'studio';
type Category = 'all' | 'coffee' | 'tea' | 'bakery';
type MenuCategory = 'coffee' | 'tea' | 'bakery';
type OrderStatus = 'pending' | 'completed' | 'cancelled';
type OrderStatusFilter = 'all' | OrderStatus;

type MenuItem = {
  id: string;
  name: string;
  category: MenuCategory;
  price: number;
  description: string;
  badge?: string;
  image?: string;
  inStock?: boolean;
};

type CartItem = {
  cartKey: string;
  menuItemId: string;
  name: string;
  category: MenuCategory;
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
  status?: OrderStatus;
  items: { menuItemId?: string; name: string; quantity: number; sweetness: string; price: number }[];
  createdAt?: string;
};

type FeedbackState = {
  type: 'success' | 'error';
  message: string;
} | null;

type ApiProblem = {
  title?: string;
  detail?: string;
  errors?: Record<string, string>;
  requestId?: string;
};

const MENU_IMAGES: Record<string, string> = {
  'matcha cream frappe with java chip':
    'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=700&q=80',
  'rose pastel latte':
    'https://images.unsplash.com/photo-1572442388796-11668a67e53d?auto=format&fit=crop&w=700&q=80',
  'lavender honey cold brew':
    'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=700&q=80',
  'butterfly pea yuzu fizz':
    'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=700&q=80',
  'strawberry cloud matcha':
    'https://images.unsplash.com/photo-1536256263959-770b48d82b0a?auto=format&fit=crop&w=700&h=500&crop=focalpoint&fp-x=0.62&fp-y=0.32&fp-z=1.2&q=80',
  'caramel macchiato blossom':
    'https://images.unsplash.com/photo-1485808191679-5f86510681a2?auto=format&fit=crop&w=700&q=80',
  'sakura white peach oolong':
    'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=700&q=80',
  'almond butter croissant':
    'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=700&q=80',
  'pastel berry scone':
    'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=700&q=80',
};

const CATEGORY_DEFAULT_IMAGE: Record<MenuCategory, string> = {
  coffee: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=700&q=80',
  tea: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=700&q=80',
  bakery: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=700&q=80',
};

const SWEETNESS_LEVELS = ['0%', '25%', '50%', '100%'] as const;
const ORDER_STATUS_FILTERS: OrderStatusFilter[] = ['all', 'pending', 'completed', 'cancelled'];
const API_BASE = '/api';

function getMenuImage(item: MenuItem): string {
  if (item.image && item.image.trim() !== '') return item.image;
  const key = item.name.toLowerCase().trim();
  return MENU_IMAGES[key] ?? CATEGORY_DEFAULT_IMAGE[item.category] ?? CATEGORY_DEFAULT_IMAGE.coffee;
}

function isValidHttpUrl(value: string): boolean {
  if (value === '') return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function formatSweetness(value: string): string {
  return value.toLowerCase().includes('sweet') ? value : value + ' Sweet';
}

function formatOrderDate(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function getOrderStatus(ord: OrderRecord): OrderStatus {
  if (ord.status === 'pending' || ord.status === 'completed' || ord.status === 'cancelled') {
    return ord.status;
  }
  return 'completed';
}

async function extractApiError(res: Response, fallbackMessage: string): Promise<string> {
  try {
    const body = (await res.json()) as ApiProblem;
    if (body.errors && Object.keys(body.errors).length > 0) {
      return Object.values(body.errors).join(' ');
    }
    if (body.detail) return body.detail;
    if (body.title) return body.title;
  } catch {
    // Response was not JSON; fall through to fallback message.
  }
  return fallbackMessage;
}

function handleImageError(event: SyntheticEvent<HTMLImageElement>, fallbackSrc: string): void {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied === 'true') return;
  img.dataset.fallbackApplied = 'true';
  img.src = fallbackSrc;
}

export default function App() {
  const [view, setView] = useState<ViewMode>('storefront');

  // Storefront menu state (server-side filtered via GET /api/menu)
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [isLoadingMenu, setIsLoadingMenu] = useState(true);
  const [menuError, setMenuError] = useState('');
  const [category, setCategory] = useState<Category>('all');
  const [search, setSearch] = useState('');
  const [selectedSweetness, setSelectedSweetness] = useState<Record<string, string>>({});

  // Full unfiltered menu list for Manage Catalog
  const [catalogMenu, setCatalogMenu] = useState<MenuItem[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  // Cart & order checkout state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [pickupNote, setPickupNote] = useState('Dine-in');
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [orderFeedback, setOrderFeedback] = useState<FeedbackState>(null);

  // Order history state (server-side filtered via GET /api/orders?status=...)
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatusFilter>('all');
  const [isLoadingOrders, setIsLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [ordersActionFeedback, setOrdersActionFeedback] = useState<FeedbackState>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  // Studio (Create / Edit / Delete Menu) state
  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<MenuCategory>('coffee');
  const [newPrice, setNewPrice] = useState('120');
  const [newDesc, setNewDesc] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [isSubmittingMenu, setIsSubmittingMenu] = useState(false);
  const [busyMenuId, setBusyMenuId] = useState<string | null>(null);
  const [studioFeedback, setStudioFeedback] = useState<FeedbackState>(null);

  const fetchStorefrontMenu = useCallback(
    async (cat: Category, query: string, signal?: AbortSignal) => {
      setIsLoadingMenu(true);
      setMenuError('');
      const params = new URLSearchParams();
      if (cat !== 'all') params.set('category', cat);
      const trimmed = query.trim();
      if (trimmed !== '') params.set('q', trimmed);
      const qs = params.toString();
      const isUnfiltered = qs === '';

      if (isUnfiltered) {
        setIsLoadingCatalog(true);
        setCatalogError('');
      }

      try {
        const menuUrl = qs ? API_BASE + '/menu?' + qs : API_BASE + '/menu';
        const res = await fetch(menuUrl, { signal });
        if (!res.ok) {
          const message = await extractApiError(res, 'Failed to load menu (HTTP ' + res.status + ').');
          throw new Error(message);
        }
        const json = (await res.json()) as { data?: MenuItem[] };
        if (!Array.isArray(json.data)) {
          throw new Error('Unexpected menu response format from server.');
        }
        setMenu(json.data);
        if (isUnfiltered) {
          setCatalogMenu(json.data);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const msg =
          err instanceof Error && err.message && !err.message.toLowerCase().includes('failed to fetch')
            ? err.message
            : 'Unable to reach the menu API. Make sure the backend server and MongoDB are running.';
        setMenuError(msg);
        if (isUnfiltered) setCatalogError(msg);
      } finally {
        if (!signal?.aborted) {
          setIsLoadingMenu(false);
          if (isUnfiltered) setIsLoadingCatalog(false);
        }
      }
    },
    []
  );

  const fetchCatalogMenu = useCallback(async (signal?: AbortSignal) => {
    setIsLoadingCatalog(true);
    setCatalogError('');
    try {
      const res = await fetch(API_BASE + '/menu', { signal });
      if (!res.ok) {
        const message = await extractApiError(res, 'Failed to load catalog (HTTP ' + res.status + ').');
        throw new Error(message);
      }
      const json = (await res.json()) as { data?: MenuItem[] };
      if (!Array.isArray(json.data)) {
        throw new Error('Unexpected menu response format from server.');
      }
      setCatalogMenu(json.data);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setCatalogError(
        err instanceof Error && err.message && !err.message.toLowerCase().includes('failed to fetch')
          ? err.message
          : 'Unable to load menu catalog. Make sure the backend server and MongoDB are running.'
      );
    } finally {
      if (!signal?.aborted) setIsLoadingCatalog(false);
    }
  }, []);

  const fetchOrders = useCallback(async (statusFilter: OrderStatusFilter, signal?: AbortSignal) => {
    setIsLoadingOrders(true);
    setOrdersError('');
    const ordersUrl =
      statusFilter === 'all'
        ? API_BASE + '/orders'
        : API_BASE + '/orders?status=' + encodeURIComponent(statusFilter);

    try {
      const res = await fetch(ordersUrl, { signal });
      if (!res.ok) {
        const message = await extractApiError(
          res,
          'Failed to load order history (HTTP ' + res.status + ').'
        );
        throw new Error(message);
      }
      const json = (await res.json()) as { data?: OrderRecord[] };
      if (!Array.isArray(json.data)) {
        throw new Error('Unexpected orders response format from server.');
      }
      setOrders(json.data);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setOrdersError(
        err instanceof Error && err.message && !err.message.toLowerCase().includes('failed to fetch')
          ? err.message
          : 'Unable to load order history. Make sure the backend server and MongoDB are running.'
      );
    } finally {
      if (!signal?.aborted) setIsLoadingOrders(false);
    }
  }, []);

  // Debounced server-side menu filtering
  useEffect(() => {
    const controller = new AbortController();
    const delay = search.trim() === '' ? 0 : 250;
    const timer = window.setTimeout(() => {
      void fetchStorefrontMenu(category, search, controller.signal);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [category, search, fetchStorefrontMenu]);

  // Server-side order status filtering
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void fetchOrders(orderStatusFilter, controller.signal);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [orderStatusFilter, fetchOrders]);

  const addToCart = (item: MenuItem) => {
    if (item.inStock === false) return;
    const sweetness = selectedSweetness[item.id] ?? '50%';
    const cartKey = item.id + '-' + sweetness;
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
          category: item.category,
          price: item.price,
          quantity: 1,
          sweetness,
          image: img,
        },
      ];
    });
    setOrderFeedback(null);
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

  const handleCheckout = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmittingOrder) return;

    if (cart.length === 0) {
      setOrderFeedback({ type: 'error', message: 'Please select at least one item from the menu.' });
      return;
    }

    const cleanCustomer = customerName.trim();
    if (cleanCustomer.length < 2) {
      setOrderFeedback({ type: 'error', message: 'Please enter your name (at least 2 characters).' });
      return;
    }

    const payload = {
      customerName: cleanCustomer,
      pickupNote,
      items: cart.map(({ menuItemId, quantity, sweetness }) => ({
        menuItemId,
        quantity,
        sweetness,
      })),
    };

    setIsSubmittingOrder(true);
    setOrderFeedback(null);

    try {
      const res = await fetch(API_BASE + '/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const message = await extractApiError(res, 'Order submission failed (HTTP ' + res.status + ').');
        setOrderFeedback({ type: 'error', message });
        return;
      }

      const json = (await res.json()) as { data: OrderRecord };
      const savedOrder = json.data;
      if (orderStatusFilter === 'all' || orderStatusFilter === 'pending') {
        setOrders(prev => [savedOrder, ...prev].slice(0, 10));
      }
      setOrdersError('');
      setCart([]);
      setCustomerName('');
      setOrderFeedback({
        type: 'success',
        message:
          'Order submitted as Pending for ' +
          savedOrder.customerName +
          ' (฿' +
          savedOrder.totalAmount +
          ').',
      });
    } catch {
      setOrderFeedback({
        type: 'error',
        message: 'Could not reach the server. Your cart was kept — please try again.',
      });
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, nextStatus: OrderStatus) => {
    if (busyOrderId) return;
    setBusyOrderId(orderId);
    setOrdersActionFeedback(null);

    try {
      const res = await fetch(API_BASE + '/orders/' + orderId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (!res.ok) {
        const message = await extractApiError(res, 'Failed to update order (HTTP ' + res.status + ').');
        setOrdersActionFeedback({ type: 'error', message });
        return;
      }

      const json = (await res.json()) as { data: OrderRecord };
      const updated = json.data;
      setOrders(prev => {
        if (orderStatusFilter !== 'all' && updated.status !== orderStatusFilter) {
          return prev.filter(o => o.id !== orderId);
        }
        return prev.map(o => (o.id === orderId ? updated : o));
      });
      setOrdersActionFeedback({
        type: 'success',
        message: 'Order for ' + updated.customerName + ' marked as ' + updated.status + '.',
      });
    } catch {
      setOrdersActionFeedback({
        type: 'error',
        message: 'Could not reach the server while updating the order status.',
      });
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleDeleteOrder = async (ord: OrderRecord) => {
    if (busyOrderId) return;
    const confirmed = window.confirm(
      'Delete order for "' + ord.customerName + '" (฿' + ord.totalAmount + ')?'
    );
    if (!confirmed) return;

    setBusyOrderId(ord.id);
    setOrdersActionFeedback(null);

    try {
      const res = await fetch(API_BASE + '/orders/' + ord.id, { method: 'DELETE' });
      if (!res.ok) {
        const message = await extractApiError(res, 'Failed to delete order (HTTP ' + res.status + ').');
        setOrdersActionFeedback({ type: 'error', message });
        return;
      }
      setOrders(prev => prev.filter(o => o.id !== ord.id));
      setOrdersActionFeedback({
        type: 'success',
        message: 'Deleted order for ' + ord.customerName + '.',
      });
    } catch {
      setOrdersActionFeedback({
        type: 'error',
        message: 'Could not reach the server while deleting the order.',
      });
    } finally {
      setBusyOrderId(null);
    }
  };

  const resetMenuForm = () => {
    setEditingMenuId(null);
    setNewName('');
    setNewCategory('coffee');
    setNewPrice('120');
    setNewDesc('');
    setNewImageUrl('');
  };

  const startEditMenu = (item: MenuItem) => {
    setEditingMenuId(item.id);
    setNewName(item.name);
    setNewCategory(item.category);
    setNewPrice(String(item.price));
    setNewDesc(item.description);
    setNewImageUrl(item.image ?? '');
    setStudioFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveMenu = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmittingMenu) return;

    const cleanName = newName.trim();
    const cleanDesc = newDesc.trim();
    const cleanImage = newImageUrl.trim();
    const parsedPrice = newPrice.trim() === '' ? NaN : Number(newPrice);

    if (cleanName.length < 3) {
      setStudioFeedback({ type: 'error', message: 'Menu name must be at least 3 characters.' });
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 1) {
      setStudioFeedback({ type: 'error', message: 'Price must be a valid number of at least 1 THB.' });
      return;
    }
    if (!cleanDesc) {
      setStudioFeedback({ type: 'error', message: 'Please enter a short description.' });
      return;
    }
    if (!isValidHttpUrl(cleanImage)) {
      setStudioFeedback({ type: 'error', message: 'Image URL must start with http:// or https://.' });
      return;
    }

    const payload = {
      name: cleanName,
      category: newCategory,
      price: parsedPrice,
      description: cleanDesc,
      image: cleanImage,
    };

    const isEditing = editingMenuId !== null;
    setIsSubmittingMenu(true);
    setStudioFeedback(null);

    try {
      const url = isEditing ? API_BASE + '/menu/' + editingMenuId : API_BASE + '/menu';
      const method = isEditing ? 'PATCH' : 'POST';
      const body = isEditing ? payload : { ...payload, badge: 'New Release' };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const fallback =
          res.status === 409
            ? 'This menu name already exists (409 Conflict).'
            : 'Could not save menu item (HTTP ' + res.status + ').';
        const message = await extractApiError(res, fallback);
        setStudioFeedback({ type: 'error', message });
        return;
      }

      const json = (await res.json()) as { data: MenuItem };
      const savedItem = json.data;

      if (isEditing) {
        setCatalogMenu(prev => prev.map(m => (m.id === savedItem.id ? savedItem : m)));
        setCart(prev =>
          prev.map(c =>
            c.menuItemId === savedItem.id
              ? {
                  ...c,
                  name: savedItem.name,
                  category: savedItem.category,
                  price: savedItem.price,
                  image: getMenuImage(savedItem),
                }
              : c
          )
        );
        setStudioFeedback({ type: 'success', message: 'Updated "' + savedItem.name + '".' });
      } else {
        setCatalogMenu(prev => [...prev, savedItem]);
        setStudioFeedback({
          type: 'success',
          message: 'Added "' + savedItem.name + '" to the MongoDB menu catalog.',
        });
      }

      setCatalogError('');
      resetMenuForm();
      void fetchStorefrontMenu(category, search);
    } catch {
      setStudioFeedback({
        type: 'error',
        message: 'Could not reach the server. Please verify the backend and MongoDB are running.',
      });
    } finally {
      setIsSubmittingMenu(false);
    }
  };

  const handleToggleStock = async (item: MenuItem) => {
    if (busyMenuId) return;
    const nextInStock = item.inStock === false;
    setBusyMenuId(item.id);
    setStudioFeedback(null);

    try {
      const res = await fetch(API_BASE + '/menu/' + item.id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inStock: nextInStock }),
      });

      if (!res.ok) {
        const message = await extractApiError(res, 'Failed to update stock (HTTP ' + res.status + ').');
        setStudioFeedback({ type: 'error', message });
        return;
      }

      const json = (await res.json()) as { data: MenuItem };
      const updated = json.data;
      setCatalogMenu(prev => prev.map(m => (m.id === updated.id ? updated : m)));
      if (updated.inStock === false) {
        setCart(prev => prev.filter(c => c.menuItemId !== updated.id));
      }
      void fetchStorefrontMenu(category, search);
      setStudioFeedback({
        type: 'success',
        message:
          '"' +
          updated.name +
          '" marked as ' +
          (updated.inStock === false ? 'Out of Stock' : 'In Stock') +
          '.',
      });
    } catch {
      setStudioFeedback({
        type: 'error',
        message: 'Could not reach the server while updating stock status.',
      });
    } finally {
      setBusyMenuId(null);
    }
  };

  const handleDeleteMenu = async (item: MenuItem) => {
    if (busyMenuId) return;
    const confirmed = window.confirm('Delete menu item "' + item.name + '" from MongoDB?');
    if (!confirmed) return;

    setBusyMenuId(item.id);
    setStudioFeedback(null);

    try {
      const res = await fetch(API_BASE + '/menu/' + item.id, { method: 'DELETE' });
      if (!res.ok) {
        const message = await extractApiError(
          res,
          'Failed to delete menu item (HTTP ' + res.status + ').'
        );
        setStudioFeedback({ type: 'error', message });
        return;
      }

      setCatalogMenu(prev => prev.filter(m => m.id !== item.id));
      setCart(prev => prev.filter(c => c.menuItemId !== item.id));
      if (editingMenuId === item.id) resetMenuForm();
      void fetchStorefrontMenu(category, search);
      setStudioFeedback({
        type: 'success',
        message: 'Deleted "' + item.name + '" from catalog.',
      });
    } catch {
      setStudioFeedback({
        type: 'error',
        message: 'Could not reach the server while deleting the menu item.',
      });
    } finally {
      setBusyMenuId(null);
    }
  };

  const ordersTabLabel =
    orderStatusFilter === 'all' ? 'Order History (' + orders.length + ')' : 'Order History';

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar-inner">
          <button type="button" className="brand-btn" onClick={() => setView('storefront')}>
            <span className="brand-title">DREAMY CUPS</span>
            <span className="brand-subtitle">Roastery & Bakehouse</span>
          </button>

          <nav className="nav-tabs" aria-label="Main navigation">
            {(
              [
                { id: 'storefront', label: 'Order Menu' },
                { id: 'orders', label: ordersTabLabel },
                { id: 'studio', label: 'Manage Catalog' },
              ] as { id: ViewMode; label: string }[]
            ).map(tab => {
              const active = view === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setView(tab.id)}
                  className={active ? 'nav-tab active' : 'nav-tab'}
                  aria-current={active ? 'page' : undefined}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* VIEW 1: STOREFRONT */}
      {view === 'storefront' && (
        <main className="main-storefront">
          <section className="hero-banner">
            <div className="hero-copy">
              <span className="hero-kicker">Daily Small-Batch Roasting</span>
              <h1 className="hero-title">Warm Minimalism in Every Poured Cup</h1>
              <p className="hero-desc">
                Select your favorite drink below, customize your preferred sweetness level in one
                click, and place your order directly to our bar.
              </p>
            </div>
            <div className="hero-media">
              <img
                src="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80"
                alt="Coffee Bar"
              />
            </div>
          </section>

          <div className="storefront-layout">
            <div>
              <div className="filter-bar">
                <div className="category-pills" role="group" aria-label="Filter by category">
                  {(['all', 'coffee', 'tea', 'bakery'] as Category[]).map(cat => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={active ? 'pill-btn active' : 'pill-btn'}
                        aria-pressed={active}
                      >
                        {cat === 'all' ? 'All Menu' : cat}
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label htmlFor="menu-search" className="sr-only">
                    Search menu items
                  </label>
                  <input
                    id="menu-search"
                    type="search"
                    className="search-input"
                    placeholder="Search coffee, tea, bakery..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>
              </div>

              {isLoadingMenu ? (
                <div className="state-box" role="status" aria-live="polite">
                  Loading menu from database...
                </div>
              ) : menuError ? (
                <div className="state-box state-box-error" role="alert">
                  <p>{menuError}</p>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => void fetchStorefrontMenu(category, search)}
                  >
                    Retry
                  </button>
                </div>
              ) : menu.length === 0 ? (
                <div className="state-box">
                  <p>No menu items match your current filter.</p>
                </div>
              ) : (
                <div className="menu-grid">
                  {menu.map(item => {
                    const currentSweet = selectedSweetness[item.id] ?? '50%';
                    const fallbackImg = CATEGORY_DEFAULT_IMAGE[item.category];
                    const isOutOfStock = item.inStock === false;
                    return (
                      <article key={item.id} className="menu-card">
                        <div>
                          <div className="menu-card-media">
                            <img
                              src={getMenuImage(item)}
                              alt={item.name}
                              onError={e => handleImageError(e, fallbackImg)}
                            />
                            <span className="menu-category-badge">{item.category}</span>
                            {isOutOfStock && <span className="out-of-stock-tag">Out of Stock</span>}
                          </div>

                          <div className="menu-card-body">
                            <h3 className="menu-card-title">{item.name}</h3>
                            <p className="menu-card-desc">{item.description}</p>
                          </div>
                        </div>

                        <div className="menu-card-footer">
                          <div className="sweetness-block">
                            <div className="sweetness-label">Sweetness Level</div>
                            <div
                              className="sweetness-grid"
                              role="group"
                              aria-label={'Sweetness for ' + item.name}
                            >
                              {SWEETNESS_LEVELS.map(lvl => {
                                const active = currentSweet === lvl;
                                return (
                                  <button
                                    key={lvl}
                                    type="button"
                                    onClick={() =>
                                      setSelectedSweetness(prev => ({ ...prev, [item.id]: lvl }))
                                    }
                                    className={active ? 'sweetness-btn active' : 'sweetness-btn'}
                                    aria-pressed={active}
                                  >
                                    {lvl}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="card-action-row">
                            <span className="menu-price">฿{item.price}</span>
                            <button
                              type="button"
                              className="add-order-btn"
                              onClick={() => addToCart(item)}
                              disabled={isOutOfStock}
                            >
                              {isOutOfStock ? 'Unavailable' : '+ Add to Order'}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            <aside className="cart-panel" aria-label="Order summary">
              <div className="cart-header">
                <h2 className="cart-title">Current Order</h2>
                <span className="cart-count">
                  {totalItems} {totalItems === 1 ? 'item' : 'items'}
                </span>
              </div>

              {cart.length === 0 ? (
                <div className="cart-empty">
                  No items selected yet. Click “+ Add to Order” on any menu card to
                  start.
                </div>
              ) : (
                <div className="cart-list">
                  {cart.map(item => (
                    <div key={item.cartKey} className="cart-item">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="cart-item-img"
                        onError={e => handleImageError(e, CATEGORY_DEFAULT_IMAGE[item.category])}
                      />
                      <div className="cart-item-info">
                        <div className="cart-item-name">{item.name}</div>
                        <div className="cart-item-meta">
                          {formatSweetness(item.sweetness)} • ฿{item.price}
                        </div>
                      </div>

                      <div className="qty-controls">
                        <button
                          type="button"
                          className="qty-btn"
                          aria-label={'Decrease quantity of ' + item.name}
                          onClick={() => updateCartQty(item.cartKey, -1)}
                        >
                          -
                        </button>
                        <span className="qty-value">{item.quantity}</span>
                        <button
                          type="button"
                          className="qty-btn"
                          aria-label={'Increase quantity of ' + item.name}
                          onClick={() => updateCartQty(item.cartKey, 1)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="cart-total-row">
                <span>Total Amount</span>
                <span>฿{totalPrice}</span>
              </div>

              <form onSubmit={handleCheckout} className="form-stack">
                <div>
                  <label htmlFor="customer-name" className="form-label">
                    Customer Name
                  </label>
                  <input
                    id="customer-name"
                    type="text"
                    className="form-input"
                    placeholder="Enter your name"
                    value={customerName}
                    onChange={e => setCustomerName(e.target.value)}
                    minLength={2}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="service-type" className="form-label">
                    Service Type
                  </label>
                  <select
                    id="service-type"
                    className="form-select"
                    value={pickupNote}
                    onChange={e => setPickupNote(e.target.value)}
                    required
                  >
                    <option value="Dine-in">Dine-in</option>
                    <option value="Takeaway">Takeaway</option>
                    <option value="Delivery">Delivery</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="primary-btn primary-btn-full"
                  disabled={isSubmittingOrder}
                >
                  {isSubmittingOrder ? 'Submitting Order...' : 'Confirm Order (฿' + totalPrice + ')'}
                </button>
              </form>

              {orderFeedback && (
                <div
                  className={
                    orderFeedback.type === 'success'
                      ? 'feedback-banner feedback-success'
                      : 'feedback-banner feedback-error'
                  }
                  role={orderFeedback.type === 'error' ? 'alert' : 'status'}
                  aria-live="polite"
                >
                  {orderFeedback.message}
                </div>
              )}
            </aside>
          </div>
        </main>
      )}

      {/* VIEW 2: ORDER HISTORY */}
      {view === 'orders' && (
        <main className="main-orders">
          <div className="panel-card">
            <div className="panel-header-row">
              <div>
                <h2 className="panel-title">Order History</h2>
                <p className="panel-subtitle">
                  Showing up to 10 most recent orders stored in MongoDB
                  {orderStatusFilter === 'all' ? '.' : ' (filtered by ' + orderStatusFilter + ').'}
                </p>
              </div>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => void fetchOrders(orderStatusFilter)}
                disabled={isLoadingOrders}
              >
                {isLoadingOrders ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>

            <div className="status-filter-row" role="group" aria-label="Filter orders by status">
              {ORDER_STATUS_FILTERS.map(status => {
                const active = orderStatusFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    className={active ? 'pill-btn active' : 'pill-btn'}
                    onClick={() => setOrderStatusFilter(status)}
                    aria-pressed={active}
                  >
                    {status === 'all' ? 'All Orders' : status}
                  </button>
                );
              })}
            </div>

            {ordersActionFeedback && (
              <div
                className={
                  ordersActionFeedback.type === 'success'
                    ? 'feedback-banner feedback-inline feedback-success'
                    : 'feedback-banner feedback-inline feedback-error'
                }
                role={ordersActionFeedback.type === 'error' ? 'alert' : 'status'}
                aria-live="polite"
              >
                {ordersActionFeedback.message}
              </div>
            )}

            {isLoadingOrders && orders.length === 0 ? (
              <div className="state-box" role="status" aria-live="polite">
                Loading order history...
              </div>
            ) : ordersError ? (
              <div className="state-box state-box-error" role="alert">
                <p>{ordersError}</p>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => void fetchOrders(orderStatusFilter)}
                >
                  Retry
                </button>
              </div>
            ) : orders.length === 0 ? (
              <p className="panel-subtitle">No orders match this status yet.</p>
            ) : (
              <div className="orders-list">
                {orders.map(ord => {
                  const formattedDate = formatOrderDate(ord.createdAt);
                  const status = getOrderStatus(ord);
                  const isBusy = busyOrderId === ord.id;
                  return (
                    <div key={ord.id} className="order-card">
                      <div className="order-card-head">
                        <div className="order-title-group">
                          <span className="order-customer">
                            {ord.customerName} —{' '}
                            <span className="order-service">{ord.pickupNote}</span>
                          </span>
                          <span className={'status-badge status-' + status}>{status}</span>
                        </div>
                        <span className="order-total">฿{ord.totalAmount}</span>
                      </div>

                      <div className="order-items-text">
                        {ord.items
                          .map(
                            i =>
                              i.name + ' x' + i.quantity + ' (' + formatSweetness(i.sweetness) + ')'
                          )
                          .join(', ')}
                      </div>

                      <div className="order-footer-row">
                        <span className="order-date">{formattedDate || 'Timestamp unavailable'}</span>
                        <div className="action-group">
                          {status === 'pending' && (
                            <>
                              <button
                                type="button"
                                className="secondary-btn"
                                disabled={isBusy}
                                onClick={() => void handleUpdateOrderStatus(ord.id, 'completed')}
                              >
                                Mark Completed
                              </button>
                              <button
                                type="button"
                                className="secondary-btn"
                                disabled={isBusy}
                                onClick={() => void handleUpdateOrderStatus(ord.id, 'cancelled')}
                              >
                                Cancel
                              </button>
                            </>
                          )}
                          {status !== 'pending' && (
                            <button
                              type="button"
                              className="secondary-btn"
                              disabled={isBusy}
                              onClick={() => void handleUpdateOrderStatus(ord.id, 'pending')}
                            >
                              Reopen
                            </button>
                          )}
                          <button
                            type="button"
                            className="danger-btn"
                            disabled={isBusy}
                            onClick={() => void handleDeleteOrder(ord)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      )}

      {/* VIEW 3: MANAGE CATALOG */}
      {view === 'studio' && (
        <main className="main-studio">
          <div className="panel-card">
            <div style={{ marginBottom: '20px' }}>
              <h2 className="panel-title">
                {editingMenuId ? 'Edit Menu Item' : 'Add New Menu Item'}
              </h2>
              <p className="panel-subtitle">
                {editingMenuId
                  ? 'Update the selected item in MongoDB via PATCH /api/menu/:id.'
                  : 'Create a new drink or bakery item in MongoDB via POST /api/menu.'}
              </p>
            </div>

            <form onSubmit={handleSaveMenu} className="form-stack">
              <div>
                <label htmlFor="menu-name" className="form-label">
                  Menu Name
                </label>
                <input
                  id="menu-name"
                  type="text"
                  className="form-input"
                  placeholder="e.g., Hojicha Oat Milk Latte"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  minLength={3}
                  required
                />
              </div>

              <div className="form-row-2">
                <div>
                  <label htmlFor="menu-category" className="form-label">
                    Category
                  </label>
                  <select
                    id="menu-category"
                    className="form-select"
                    value={newCategory}
                    onChange={e => setNewCategory(e.target.value as MenuCategory)}
                    required
                  >
                    <option value="coffee">Coffee</option>
                    <option value="tea">Tea & Matcha</option>
                    <option value="bakery">Bakery</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="menu-price" className="form-label">
                    Price (฿)
                  </label>
                  <input
                    id="menu-price"
                    type="number"
                    className="form-input"
                    min={1}
                    step="any"
                    value={newPrice}
                    onChange={e => setNewPrice(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="menu-description" className="form-label">
                  Description
                </label>
                <input
                  id="menu-description"
                  type="text"
                  className="form-input"
                  placeholder="Short tasting notes and ingredients..."
                  value={newDesc}
                  onChange={e => setNewDesc(e.target.value)}
                  required
                />
              </div>

              <div>
                <label htmlFor="menu-image-url" className="form-label">
                  Image URL (Optional)
                </label>
                <input
                  id="menu-image-url"
                  type="url"
                  className="form-input"
                  placeholder="https://images.unsplash.com/..."
                  value={newImageUrl}
                  onChange={e => setNewImageUrl(e.target.value)}
                />
                <p className="field-hint">
                  Must start with http:// or https://. Leave blank to use a default category photo.
                </p>
              </div>

              <div className="form-actions-row">
                <button type="submit" className="primary-btn" disabled={isSubmittingMenu}>
                  {isSubmittingMenu
                    ? 'Saving...'
                    : editingMenuId
                      ? 'Update Menu Item'
                      : 'Save Menu Item'}
                </button>
                {editingMenuId && (
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={resetMenuForm}
                    disabled={isSubmittingMenu}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>

            {studioFeedback && (
              <div
                className={
                  studioFeedback.type === 'success'
                    ? 'feedback-banner feedback-success'
                    : 'feedback-banner feedback-error'
                }
                role={studioFeedback.type === 'error' ? 'alert' : 'status'}
                aria-live="polite"
              >
                {studioFeedback.message}
              </div>
            )}
          </div>

          <div className="panel-card">
            <div className="panel-header-row">
              <div>
                <h2 className="panel-title">Existing Menu Items ({catalogMenu.length})</h2>
                <p className="panel-subtitle">
                  Edit details, toggle stock availability, or delete items from MongoDB.
                </p>
              </div>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => void fetchCatalogMenu()}
                disabled={isLoadingCatalog}
              >
                {isLoadingCatalog ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>

            {isLoadingCatalog && catalogMenu.length === 0 ? (
              <div className="state-box" role="status" aria-live="polite">
                Loading menu catalog...
              </div>
            ) : catalogError ? (
              <div className="state-box state-box-error" role="alert">
                <p>{catalogError}</p>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => void fetchCatalogMenu()}
                >
                  Retry
                </button>
              </div>
            ) : catalogMenu.length === 0 ? (
              <p className="panel-subtitle">No menu items found in MongoDB yet.</p>
            ) : (
              <div className="catalog-list">
                {catalogMenu.map(item => {
                  const isOutOfStock = item.inStock === false;
                  const isBusy = busyMenuId === item.id;
                  return (
                    <div key={item.id} className="catalog-row">
                      <div className="catalog-main">
                        <img
                          src={getMenuImage(item)}
                          alt={item.name}
                          className="catalog-thumb"
                          onError={e => handleImageError(e, CATEGORY_DEFAULT_IMAGE[item.category])}
                        />
                        <div className="catalog-info">
                          <div className="catalog-title-row">
                            <span className="catalog-name">{item.name}</span>
                            <span
                              className={
                                isOutOfStock
                                  ? 'status-badge status-cancelled'
                                  : 'status-badge status-completed'
                              }
                            >
                              {isOutOfStock ? 'Out of Stock' : 'In Stock'}
                            </span>
                          </div>
                          <div className="catalog-meta">
                            {item.category} • ฿{item.price}
                          </div>
                        </div>
                      </div>

                      <div className="action-group">
                        <button
                          type="button"
                          className="secondary-btn"
                          disabled={isBusy}
                          onClick={() => startEditMenu(item)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="secondary-btn"
                          disabled={isBusy}
                          onClick={() => void handleToggleStock(item)}
                        >
                          {isOutOfStock ? 'Mark In Stock' : 'Mark Out of Stock'}
                        </button>
                        <button
                          type="button"
                          className="danger-btn"
                          disabled={isBusy}
                          onClick={() => void handleDeleteMenu(item)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      )}
    </div>
  );
}