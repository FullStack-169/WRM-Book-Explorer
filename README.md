# Dreamy Cups — Roastery & Bakehouse

A warm minimalist Full-Stack coffee shop & bakery web application built for the **DTI201 Full Stack Software Developer** course.

## About This Project
**Dreamy Cups** is an end-to-end coffee and bakery ordering application powered by a React 19 + TypeScript storefront (Vite), an Express 5 REST API, and MongoDB persistence via Mongoose 9.

## Key Features
- **Order Menu (`/`):** Browse menu items fetched from MongoDB, filter by category (`Coffee`, `Tea`, `Bakery`), search by keyword, pick sweetness levels (`0%`, `25%`, `50%`, `100%`), and submit orders with live cart totals.
- **Order History:** Displays up to the **10 most recent** completed orders stored in MongoDB (`GET /api/orders`) with formatted timestamps and a manual **Refresh** button.
- **Manage Catalog:** Add new coffee, tea, or bakery items (`POST /api/menu`) including an optional `Image URL` persisted to MongoDB, with client- and server-side validation (`422`), duplicate name protection (`409`), and automatic default category image fallback.
- **Real Async States & Accessibility:** Dedicated loading, empty, and error states with **Retry** buttons (no silent mock fallbacks when the API is unavailable), associated form labels (`htmlFor`/`id`), ARIA states, keyboard focus outlines, and responsive layouts (`960px` and `600px` breakpoints).
- **Logical ER-Diagram & Engineering Trace:** See `docs/ER-Diagram.html` and `docs/ReasoningTrace.md`.

## Coffee Shop Data Modeling (ER-Diagram)

> **Persistence Note:** `MENU_ITEM` and `SALES_ORDER` (with embedded `ORDER_ITEM` subdocuments) are persisted as MongoDB collections via Mongoose. `CUSTOMER` cart sessions are managed client-side in React state before checkout.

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
        string status "pending | completed"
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
| `GET` | `/api/menu` | List all menu items from MongoDB | `200` |
| `POST` | `/api/menu` | Create a new menu item (validates fields & `http`/`https` image URL) | `201`, `400`, `409`, `422` |
| `GET` | `/api/orders` | List up to 10 most recent orders (`createdAt` desc) | `200` |
| `POST` | `/api/orders` | Create an order with server-side price/name lookup from MongoDB | `201`, `400`, `404`, `409`, `422` |

## Technologies Used
1. **Frontend:** React 19 (`19.2`), Vite 8, TypeScript 6, CSS3, `oxlint`
2. **Backend:** Node.js (native `--env-file`), Express 5 (`5.3`), Mongoose 9 (`9.12`)
3. **Database:** MongoDB (Docker container on port `27018` or MongoDB Atlas via `MONGODB_URI`)

## How to Run Locally

### Prerequisites
- Node.js (with `--env-file` support, e.g. Node 20.6+)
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
*(Use `npm start` to run without `--watch` mode. On first boot against an empty database, `src/server.js` automatically seeds 9 initial menu items.)*

### 3. Start the React Frontend (`http://localhost:5173`)
Open a second terminal at the project root:
```bash
npm install
npm run dev
```
Vite proxies `/api/*` requests to `http://localhost:3001` via `vite.config.ts`.

### 4. Lint & Production Build
```bash
npm run lint
npm run build
```

## Recent Improvements Summary
- **Backend & Database:**
  - Replaced client-trusted order pricing in `POST /api/orders` with authoritative MongoDB lookups (`MenuItem.find`) and stock checks, rounded to 2 decimals.
  - Added validated `image` field (`http://` / `https://` only) to `MenuItem` schema and `ALLOWED_SWEETNESS` / `ALLOWED_PICKUP_NOTES` / positive-integer `quantity` constraints to `Order` schema.
  - Added field-level `422` `application/problem+json` errors, `price >= 1` enforcement, `GET /api/health`, `100kb` JSON body limit, optional `CORS_ORIGIN`, Express 5 `404` catch-all, global error-handling middleware (handling malformed JSON `400`, `ValidationError`, `CastError`, `11000` duplicates, and unexpected `500` errors), and `MONGODB_URI` startup guard.
  - Fixed `backend/package.json` entry (`src/server.js`) and added `npm start`.
- **API & Project Configuration:**
  - Configured `server.proxy` in `vite.config.ts` (`/api` → `http://localhost:3001`) and switched frontend requests to relative `/api` paths.
  - Removed redundant `express`/`mongoose` dependencies and the broken root `seed` script from root `package.json`.
- **Frontend & UX:**
  - Removed fake fallback data (`FALLBACK_MENU`, `fallbackOrder`, `localItem`) that previously masked API failures; added real loading, error, empty, and retry states with `AbortController`.
  - Fixed sweetness payload mismatch (`'50%'` instead of `'50% Sweet'`), fixed `Number(newPrice) || 100` form bug, persisted `image` URLs via `POST /api/menu`, and added image `onError` fallback.
  - Fixed the CSS universal reset typo (`- {` → `* {`) in `src/App.css`, refactored inline styles into CSS classes with responsive breakpoints, updated `index.html` title/meta description, added accessible form labels/ARIA attributes, and clarified Order History shows up to 10 most recent orders.