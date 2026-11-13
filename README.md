# Werapatra Dreamy Cups

A pastel floral-themed Full-Stack coffee shop & bakery web application built for the **DTI201 Full Stack Software Developer** course.

## About This Project
**Werapatra Dreamy Cups** is an end-to-end e-commerce coffee ordering application featuring a responsive React + TypeScript storefront, an Express REST API, and MongoDB persistence with Mongoose schemas.

## Key Features
- **Interactive Menu Catalog:** Filter by category (`Coffee`, `Tea`, `Bakery`), search by keyword, and customize sweetness levels (`0%`, `25%`, `50%`, `100%`).
- **Live Order Basket & Checkout:** Add customized drinks to the cart, adjust quantities dynamically, and submit orders to MongoDB (`POST /api/orders`).
- **Barista Studio (Menu Management):** Add new pastel drinks directly to the database (`POST /api/menu`) with `422` validation and `409` duplicate title protection.
- **Logical ER-Diagram:** Full visual diagram located at `docs/ER-Diagram.html`.

## Coffee Shop Data Modeling (ER-Diagram)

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
        string name
        string nameKey "Unique Index"
        string category "coffee | tea | bakery"
        number price
        string description
        string badge
        boolean inStock
    }

    SALES_ORDER {
        ObjectId _id PK
        string customerName
        string pickupNote
        number totalAmount
        string status
        datetime createdAt
    }

    ORDER_ITEM {
        string menuItemId FK
        string name
        number price
        number quantity
        string sweetness
    }
```

## Technologies Used
1. **Frontend:** React 19 (Vite), TypeScript, CSS3
2. **Backend:** Node.js, Express.js
3. **Database:** MongoDB 7 (Docker) & Mongoose ODM

## How to Run Locally

1. **Start MongoDB & Backend API:**
   ```bash
   cd backend
   npm install
   npm run dev
   ```
2. **Start React Frontend:**
   ```bash
   npm install
   npm run dev
   ```