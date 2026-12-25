# Dreamy Cups — Roastery & Bakehouse

A warm minimalist Full-Stack coffee shop & bakery web application built for the **DTI201 Full Stack Software Developer** course.

## About This Project
**Dreamy Cups** is an end-to-end coffee and bakery ordering application powered by a React 19 + TypeScript storefront (Vite), an Express 5 REST API, and MongoDB persistence via Mongoose 9, backed by automated API integration tests using Node's built-in `node:test` runner.

## Key Features
- **Order Menu:** Browse menu items with server-side category and keyword filtering (`GET /api/menu?category=&q=`), customize sweetness levels (`0%`, `25%`, `50%`, `100%`), and submit orders with server-computed totals (`POST /api/orders`).
- **Order History:** View up to the **10 most recent** orders stored in MongoDB, filter server-side by status (`All`, `Pending`, `Completed`, `Cancelled`), update statuses (`Mark Completed`, `Cancel`, `Reopen` via `PATCH /api/orders/:id`), and delete orders (`DELETE /api/orders/:id`).
- **Manage Catalog:** Full menu CRUD — create items (`POST /api/menu`) with optional persisted `Image URL`, edit existing items or toggle stock availability (`PATCH /api/menu/:id`), and delete items (`DELETE /api/menu/:id`), with validation (`422`), duplicate name protection (`409`), and automatic category image fallback.
- **Real Async States & Accessibility:** Dedicated loading, empty, and error states with **Retry** buttons (no silent mock fallbacks when the API is unavailable), debounced search with `AbortController`, associated labels (`htmlFor`/`id`), ARIA states, keyboard focus outlines, and responsive breakpoints (`960px` and `640px`).
- **Automated Integration Tests:** 12 integration tests in `backend/tests/api.test.js` covering health checks, full CRUD on menu/orders, query filtering, regex-safe search, server-side pricing, stock checks, validation, duplicate conflicts, malformed JSON, and `404` handling.
- **Logical ER-Diagram & Engineering Trace:** See `docs/ER-Diagram.html` and `docs/ReasoningTrace.md`.

## Coffee Shop Data Modeling (ER-Diagram)

> **Persistence Note:** `MENU_ITEM` and `SALES_ORDER` (with embedded `ORDER_ITEM` subdocuments) are persisted as MongoDB collections via Mongoose. Shopping cart state is managed client-side in React before checkout.

```mermaid
erDiagram
    CUSTOMER ||--o| CART : "has (0..1)"
    CART ||--o{ CART_ITEM : "contains (0..*)"
    MENU_ITEM ||--o{ CART_ITEM : "referenced in"
    CUSTOMER ||--o{ SALES_ORDER : "creates (0..*)"
    SALES_ORDER ||--|{ ORDER_ITEM : "contains (1..*)"
    MENU_ITEM ||--o{ ORDER_ITEM : "referenced in"
    CATEGORY ||--o{ MENU_ITEM : "categorizes (0..*)"

    MENU_ITEM {
        ObjectId _id PK
        string name "minlength 3"
        string nameKey "Unique Index"
        string category "coffee | tea | bakery"
        number price "min 1"
        string description
        string image "Optional http/https URL"
        string badge
        boolean inStock
        datetime createdAt
        datetime updatedAt
    }

    SALES_ORDER {
        ObjectId _id PK
        string customerName "minlength 2"
        string pickupNote "Dine-in | Takeaway | Delivery"
        number totalAmount "Server-computed"
        string status "pending | completed | cancelled"
        datetime createdAt
        datetime updatedAt
    }

    ORDER_ITEM {
        string menuItemId FK
        string name "Snapshot from DB"
        number price "Snapshot from DB"
        number quantity "Integer >= 1"
        string sweetness "0% | 25% | 50% | 100%"
    }
```

## REST API Endpoints

Every response includes an `X-Request-Id` header. Error responses use `application/problem+json` (`type`, `title`, `status`, `detail`, `errors`, `requestId`).

| Method | Endpoint | Description | Key Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Check API and MongoDB connection state | `200`, `503` |
| `GET` | `/api/menu` | List menu items; supports `?category=`, `?inStock=`, `?q=` (regex-escaped) | `200`, `422` |
| `GET` | `/api/menu/:id` | Get a single menu item by ObjectId | `200`, `400`, `404` |
| `POST` | `/api/menu` | Create a menu item (validates fields & `http`/`https` image URL) | `201`, `400`, `409`, `422` |
| `PATCH` | `/api/menu/:id` | Partially update menu fields or toggle `inStock` | `200`, `400`, `404`, `409`, `422` |
| `DELETE` | `/api/menu/:id` | Delete a menu item by ObjectId | `200`, `400`, `404` |
| `GET` | `/api/orders` | List orders (`createdAt` desc); supports `?status=` and `?limit=1..50` (default `10`) | `200`, `422` |
| `GET` | `/api/orders/:id` | Get a single order by ObjectId | `200`, `400`, `404` |
| `POST` | `/api/orders` | Create a `pending` order with server-side price/name lookup from MongoDB | `201`, `400`, `404`, `409`, `422` |
| `PATCH` | `/api/orders/:id` | Update order `status` (`pending` / `completed` / `cancelled`) or `pickupNote` | `200`, `400`, `404`, `422` |
| `DELETE` | `/api/orders/:id` | Delete an order by ObjectId | `200`, `400`, `404` |

## Technologies Used
1. **Frontend:** React 19 (`19.2`), Vite 8, TypeScript 6, CSS3, `oxlint`
2. **Backend:** Node.js (native `--env-file` & `node:test`), Express 5 (`5.3`), Mongoose 9 (`9.12`)
3. **Database:** MongoDB (Docker container on port `27018` or MongoDB Atlas via `MONGODB_URI`)

## How to Run Locally

### Prerequisites
- Node.js (with `--env-file` and `node:test` support, e.g. Node 20.6+)
- Docker Desktop (for local MongoDB on port `27018`) **or** a MongoDB Atlas connection string

### 1. Configure Environment & Start MongoDB
Create `backend/.env` from `backend/.env.example` (never commit `backend/.env` to Git):
```env
PORT=3001
MONGODB_URI=mongodb://127.0.0.1:27018/dreamy_cups
# Optional: restrict allowed frontend origin
# CORS_ORIGIN=http://localhost:5173
```

If using Docker for local MongoDB:
```bash
docker run -d --name dreamy-mongo -p 27018:27017 mongo:latest
```
*(If the container already exists, start it from Docker Desktop or run `docker start <container-name>`.)*

### 2. Start the Backend API (`http://localhost:3001`)
```bash
cd backend
npm install
npm run dev
```
*(Use `npm start` to run without `--watch`. On first boot against an empty database, `src/server.js` automatically seeds 9 initial menu items.)*

### 3. Start the React Frontend (`http://localhost:5173`)
Open a second terminal at the project root:
```bash
npm install
npm run dev
```
Vite proxies `/api/*` requests to `http://localhost:3001` via `vite.config.ts`.

### 4. Automated Tests, Lint & Production Build
Run the API integration test suite (uses an isolated `*_test` database and refuses to wipe non-test databases):
```bash
cd backend
npm test
```
Latest verified run: **12/12 passing** (`node --test tests/api.test.js`).

Lint and build the frontend:
```bash
npm run lint
npm run build
```

## Summary of Improvements
- **Full CRUD & Query Filtering:** Added `GET /:id`, `PATCH /:id`, and `DELETE /:id` for both `/api/menu` and `/api/orders`, plus regex-safe `?category=&q=&inStock=` and `?status=&limit=` filters and `cancelled` / default `pending` order workflow.
- **Security & Validation:** Enforced server-side MongoDB pricing and stock checks in `POST /api/orders`, validated `http://`/`https://` image URLs, `ALLOWED_SWEETNESS` / `ALLOWED_PICKUP_NOTES` / `ALLOWED_ORDER_STATUSES`, positive-integer `quantity`, `price >= 1`, `application/problem+json` errors with `X-Request-Id`, `100kb` JSON limit, `404` catch-all, and global error-handling middleware.
- **Automated Testing:** Added 12 `node:test` integration tests in `backend/tests/api.test.js` with strict `_test` database safety guard.
- **Frontend & CSS Cleanup:** Wired storefront search/category filters, order status management, and menu edit/stock/delete controls to real API endpoints; removed mock fallback data in favor of real loading/empty/error/retry states; fixed Vite default `src/index.css` centering/dark-mode conflicts and the `src/App.css` `* {` reset; widened the search input; and cleaned up legacy root starter files.