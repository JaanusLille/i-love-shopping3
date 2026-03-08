# Wolfram Electronics

Wolfram Electronics is a modern full-stack €-commerce platform for electronics. Currently based in Estonia, but looking to expand. 

Built with Spring-Boot, React and PostgreSQL, this application provides you a complete shopping experience with user authentification, product browsing, faceted search, and shopping cart functionality.











<br>
<br>

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
  - [API Endpoints](#api-endpoints)
  - [Image Handling](#image-handling)
- [Database Schema (ERD)](#database-schema-erd)
- [Database Scalability & Growth Support](#database-scalability--growth-support)
- [Performance Analysis Report](#performance-analysis-report)
- [Potential Bottlenecks and Solutions](#potential-bottlenecks-and-solutions)
- [Stripe Integration](#stripe-integration)
- [RabbitMQ Integration](#rabbitmq-integration)
- [Encryption](#encryption)
- [PCI DSS Compliance](#pci-dss-compliance)
- [CIA Principles](#cia-principles)
- [Semantic HTML & Accessibility](#semantic-html--accessibility)
- [In-ADS Integration (Estonian Address Validation)](#in-ads-integration-estonian-address-validation)
- [Prerequisites](#prerequisites)
- [Docker Containers](#docker-containers)
- [Setup Instructions](#setup-instructions)
- [Usage Guide](#usage-guide)
  - [Accessing the Application](#accessing-the-application)
  - [User Authentication](#user-authentication)
  - [Product Browsing](#product-browsing)
  - [Shopping Cart](#shopping-cart)
  - [Checkout](#checkout)
  - [Order Management](#order-management)
- [System Configuration](#system-configuration)
- [Additional Notes](#additional-notes)
- [License](#license)








<br>
<br>

## Overview

Wolfram Electronics is a comprehensive €-commerce solution designed for selling you all the €lectronics that you did not know you needed. 
The application consists of:

- **Backend**: RESTful API built with Spring-Boot 3.5.7, providing you secure authentification, product management, and search capabilities
- **Frontend**: Modern React application with TypeScript, offering you an intuitive user interface for browsing products and purchasing products
- **Database**: PostgreSQL database for persistent data storage
- **Infrastructure**: Fully containerized with Docker for easy deployment and development

The application supports multiple authentification methods, advanced product search with faceted filtering, and a complete shopping cart experience.









<br>
<br>

## Features

### Authentication & Security
- **JWT-based Authentication**: Secure token-based authentification with access tokens and refresh tokens
- **OAuth2 Integration**: So you can sign in with Google
- **Two-Factor Authentication (2FA)**: Optional TOTP-based 2FA for enhanced security
- **Password Reset**: Email-based password recovery system
- **reCAPTCHA**: Bot Protection on registration and login

### Product Management
- **Product Catalog**: Browse products by category (Laptops, Desktops, Monitors, etc.)
- **Quick Search with Suggestions**: As-you-type search suggestions in the header with product thumbnails, brand names, and prices
- **Faceted Search**: Advanced search with filtering by multiple attributes (brand, price range, specifications)
- **Product Details**: Detailed product pages with images and specifications
- **Pagination**: Efficient pagination for large product lists
- **Sorting**: Multiple sorting options (relevance, price, etc.)

### User Features
- **User Registration & Login**: Secure account creation and authentification
- **User Profile**: View and manage account information
- **Shopping Cart**: Add products to cart and manage items
- **Account Management**: Delete your acccount if you think you can find better prices elsewhere

### Order & Checkout
- **Order Management**: View order history, order details, and cancel orders
- **Guest Checkout**: Complete purchases without creating an account; order lookup via email link
- **Registered User Checkout**: Checkout while logged in; orders linked to your account
- **Order Confirmation Emails**: Email sent after successful payment with order details
      **NOTE**: Currently the System is set up so that an Email is sent to your address even after unsuccessful transactions. 
- **Refund Confirmation Emails**: Email sent when a paid order is canceled and refunded
- **Stock Reservation During Checkout**: Items are reserved when you start checkout so they are held for you until payment or expiry

### Additional Features
- **Email Notifications**: Password reset emails via SMTP
- **CORS Configuration**: Properly configured for frontend <-> backend communication
- **Docker Support**: Complete containerization for easy deployment
















<br>
<br>

## Tech Stack

### Backend
- **Framework**: Spring Boot 3.5.7
- **Language**: Java 21
- **Security**: Spring Security with JWT
- **Database**: PostgreSQL 16
- **ORM (Object-Relational Mapping)**: Spring Data JPA / Hibernate
- **Build Tool**: Maven
- **Other**: OAuth2 Client, TOTP (Two-Factor Authentication), Spring Mail

### Frontend
- **Framework**: React 19.1.1
- **Language**: TypeScript
- **Build Tool**: Vite 7.1.7
- **Routing**: React Router DOM 7.9.6
- **HTTP Client**: Axios
- **State Management**: Zustand
- **Data Fetching**: TanStack React Query
- **Web Server**: Nginx

### Infrastructure
- **Containerization**: Docker & Docker Compose
- **Database Management**: pgAdmin


<br>
<br>

## Architecture

This section describes the runtime architecture of the application: how requests flow through the system, what API endpoints are available, and how product images are managed.


### API Endpoints

All endpoints are prefixed with `/api` (configured via `server.servlet.context-path`). Authentication is JWT-based unless noted otherwise.

#### Public Endpoints (no authentication required)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/users/register` | Register a new account |
| POST | `/users/login` | Login (email + password) |
| POST | `/users/login/verify-2fa` | Verify 2FA code during login |
| POST | `/users/login/complete-2fa-setup` | Complete mandatory staff 2FA setup on first login |
| POST | `/users/refresh` | Refresh access token using refresh token |
| POST | `/users/revoke` | Revoke a refresh token |
| POST | `/users/forgot-password` | Request a password reset email |
| POST | `/users/reset-password` | Reset password with token from email |
| GET | `/login/oauth2/**` | OAuth2 redirect flow (Google sign-in) |
| GET | `/products` | List products (paginated; optional `category` query param) |
| GET | `/products/search` | Faceted search (brands, categories, price range, free text) |
| GET | `/products/suggestions` | Quick search suggestions (lightweight; returns up to 6 matching products by name or brand) |
| GET | `/products/{slug}` | Get product details by URL-friendly slug (e.g. `lenovo-ideapad-5`) |
| GET | `/products/{slug}/recommendations` | Get related product recommendations |
| GET | `/reviews/product/{slug}` | List reviews for a product (supports sorting + pagination) |
| GET | `/reviews/product/{slug}/summary` | Get aggregated review summary (average rating, counts) |
| GET | `/static/**` | Serve static files (product images) |
| POST | `/orders/reserve` | Reserve stock for checkout |
| POST | `/orders/checkout` | Create Stripe checkout session |
| POST | `/orders/cancel` | Cancel order by Stripe session ID |
| POST | `/orders/webhook` | Stripe webhook (payment events, signature-verified) |
| GET | `/orders/by-token` | Look up order by access token (guest email link) |
| POST | `/orders/by-token/cancel` | Cancel order by access token |
| POST | `/support/contact` | Submit contact/support form with optional attachments |

#### Authenticated Endpoints (JWT required)

**Cart** (`/cart`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/cart` | Get current users cart |
| POST | `/cart/items` | Add item to cart |
| PUT | `/cart/items/{itemId}` | Update item quantity |
| DELETE | `/cart/items/{itemId}` | Remove item from cart |
| DELETE | `/cart` | Clear entire cart |

**User Profile** (`/users/me`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/users/me` | Get current user info |
| DELETE | `/users/me` | Delete own account |
| POST | `/users/me/2fa/setup` | Begin 2FA setup (returns QR code) |
| POST | `/users/me/2fa/verify` | Verify TOTP code and enable 2FA |
| DELETE | `/users/me/2fa` | Disable 2FA |

**My Orders** (`/orders`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/orders` | List own orders (filters: status, dateFrom, dateTo; sorting; pagination) |
| GET | `/orders/{id}` | Get own order details |
| POST | `/orders/{id}/cancel` | Cancel own order (refund if already paid) |
| GET | `/orders/pending-confirmation` | List delivered orders awaiting customer delivery confirmation |
| POST | `/orders/{id}/confirm-delivery` | Confirm order delivery (customer action) |

**Reviews** (`/reviews`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/reviews/product/{slug}/mine` | Get current users own review for a product |
| GET | `/reviews/product/{slug}/can-review` | Check if current user is eligible to review a product |
| POST | `/reviews/product/{slug}` | Create a review for a product |
| PUT | `/reviews/{reviewId}` | Update own review |
| DELETE | `/reviews/{reviewId}` | Delete own review |
| POST | `/reviews/{reviewId}/vote` | Vote helpful/unhelpful on a review |

#### Staff / Admin Endpoints (JWT + role verification)

Role checks are enforced both at the controller level and the service layer (defense-in-depth).

**Product Management** (`/admin/products`) - requires ADMIN or PRODUCT_MANAGER

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/products` | List all products (paginated, sortable) |
| GET | `/admin/products/{id}` | Get product |
| POST | `/admin/products` | Create product |
| PATCH | `/admin/products/{id}` | Update product |
| DELETE | `/admin/products/{id}` | Delete product |
| POST | `/admin/products/images/upload` | Upload a product image (multipart) |
| PATCH | `/admin/products/images/rename` | Rename a product image file |
| DELETE | `/admin/products/images/{filename}` | Delete a product image file |
| POST | `/admin/products/bulk-upload` | Bulk upload products from CSV/JSON + optional images ZIP |
| GET | `/admin/products/brands` | List brands |
| POST | `/admin/products/brands` | Create brand |
| PUT | `/admin/products/brands/{id}` | Update brand |
| DELETE | `/admin/products/brands/{id}` | Delete brand |
| GET | `/admin/products/categories` | List categories |
| POST | `/admin/products/categories` | Create category |
| PUT | `/admin/products/categories/{id}` | Update category |
| DELETE | `/admin/products/categories/{id}` | Delete category |

**User Management** (`/admin/users`) - requires ADMIN

| Method | Path | Description |
|--------|------|-------------|
| POST | `/admin/users` | Create user (any role; sends set-password email) |
| GET | `/admin/users` | List all users |
| GET | `/admin/users/{userId}` | Get user |
| PUT | `/admin/users/{userId}` | Update user |
| DELETE | `/admin/users/{userId}` | Delete user |

**Customer Management** (`/admin/customers`) - requires ADMIN or CUSTOMER_MANAGER

| Method | Path | Description |
|--------|------|-------------|
| POST | `/admin/customers` | Create customer (sends set-password email) |
| GET | `/admin/customers` | List all customers |
| GET | `/admin/customers/{customerId}` | Get customer |
| PUT | `/admin/customers/{customerId}` | Update customer |
| DELETE | `/admin/customers/{customerId}` | Delete customer |

**Order Management** (`/admin/orders`) - requires ADMIN or ORDER_MANAGER

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/orders` | List all orders (decrypted; client-side filtering) |
| GET | `/admin/orders/{id}` | Get order details |
| PATCH | `/admin/orders/{id}/status` | Change order status (enforces valid transitions) |
| PATCH | `/admin/orders/{id}/shipping` | Update shipping info (only for PENDING_PAYMENT / PAID) |

**Review Management** (`/admin/reviews`) - requires ADMIN or REVIEW_MANAGER

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/reviews` | List all reviews |
| POST | `/admin/reviews` | Create review on behalf of a user/product |
| PUT | `/admin/reviews/{reviewId}` | Update a review |
| DELETE | `/admin/reviews/{reviewId}` | Delete a review |
| GET | `/admin/reviews/{reviewId}/votes` | List votes for a specific review |
| DELETE | `/admin/reviews/votes/{voteId}` | Delete a single vote |
| DELETE | `/admin/reviews/{reviewId}/votes` | Delete all votes for a review |

### Image Handling

Product images are stored on the filesystem and referenced in the `product_image` database table. There is no server-side image processing (resizing, thumbnailing, etc.); images are stored and served as-is.

#### The `ProductImage` Entity

`ProductImage` is a JPA entity with its own database table (`product_image`). It does **not** store the actual image bytes - only a URL pointer to a file on disk.

| Field | Type | Description |
|-------|------|-------------|
| `id` | `bigint` (PK) | Auto-generated primary key |
| `product_id` | `bigint` (FK) | The product this image belongs to (`@ManyToOne`) |
| `url` | `text` | Path used to fetch the image (e.g. `/api/static/images/products/laptop.jpg`) |
| `alt` | `varchar` | Alt text for accessibility |
| `sortOrder` | `integer` | Controls display order in product galleries (ascending) |

The relationship on the `Product` side is `@OneToMany(cascade = ALL, orphanRemoval = true)`, which means:

- **Cascade**: when a product is saved or deleted, its images are automatically saved or deleted too.
- **Orphan removal**: removing an image from a products list automatically deletes the `ProductImage` row from the database.
- **Ordering**: images are sorted by `sortOrder ASC` via `@OrderBy`.

Because the entity only stores a URL, the system has **two things to keep in sync**: the actual file on disk and the `ProductImage` row in the database. The same image file can be referenced by multiple products (multiple `ProductImage` rows can share the same `url`), which is why rename and delete operations use bulk queries that update or remove **all** rows matching a given URL.

#### Upload

Staff users upload images via `POST /api/admin/products/images/upload` (multipart form). The backend:

1. Validates that `Content-Type` starts with `image/`
2. Sanitizes the filename (strips non-alphanumeric characters except `.`, `-`, `_`)
3. Saves the file to `{static.files.path}/images/products/` on disk
4. Returns the URL (e.g. `/api/static/images/products/laptop-photo.jpg`)

The returned URL is then associated with a product in the `product_image` table.

For bulk uploads, `POST /api/admin/products/bulk-upload` accepts a CSV or JSON data file and an optional ZIP archive containing images. Image filenames referenced in the data file are matched to files extracted from the ZIP.

#### Storage

Images live on the local filesystem under the path configured by `static.files.path` (default: `src/main/resources/static`). The directory structure is:

```
{static.files.path}/
  images/
    products/
      laptop-photo.jpg
      monitor-front.png
      ...
```

#### Serving

The `StaticResourceController` handles `GET /api/static/**` requests. It resolves the requested path against the base directory, checks for path-traversal attacks, determines the content type from the file extension (PNG, JPEG, GIF, SVG), and returns the file with a `Cache-Control: public, max-age=3600` header.

This endpoint is publicly accessible (no authentication required) so that product images load for all visitors.

#### Rename and Delete

- **Rename** (`PATCH /api/admin/products/images/rename`): renames the file on disk and updates all matching `product_image` rows in the database via `ProductImageRepository.updateUrlByOldUrl()`.
- **Delete** (`DELETE /api/admin/products/images/{filename}`): deletes the file from disk and removes all matching `product_image` rows via `ProductImageRepository.deleteAllByUrl()`.

Both operations keep the filesystem and database in sync.















<br>
<br>

## Database Schema (ERD)

The database schema currently consists of 15 tables organized around users, products, reviews, carts, orders, and their relationships. Below is our current Entity Relationship Diagram:

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "has"
    users ||--o| carts : "has"
    users ||--o{ orders : "places"
    users ||--o{ reviews : "writes"
    users ||--o{ review_votes : "casts"
    brand ||--o{ product : "has"
    category ||--o{ product : "belongs to"
    product ||--o{ product_image : "has"
    product ||--o| laptop_details : "may have"
    product ||--o| desktop_details : "may have"
    product ||--o| monitor_details : "may have"
    product ||--o{ reviews : "receives"
    reviews ||--o{ review_votes : "has"
    carts ||--o{ cart_items : "has"
    cart_items }o--|| product : "references"
    orders ||--o{ order_items : "has"
    order_items }o--|| product : "references"
    users {
        bigint id PK
        varchar email UK
        varchar passwordHash
        varchar firstName
        varchar lastName
        varchar phoneNumber
        varchar role
        varchar provider
        varchar providerId
        varchar resetToken
        varchar resetTokenHash
        timestamp resetTokenExpiry
        varchar twoFactorSecret
        boolean twoFactorEnabled
        timestamp createdAt
        timestamp updatedAt
    }
    refresh_tokens {
        bigint id PK
        varchar token UK
        varchar tokenHash UK
        bigint user_id FK
        timestamp expiresAt
        boolean revoked
        timestamp createdAt
    }
    brand {
        bigint id PK
        varchar name UK
        varchar slug UK
    }
    category {
        bigint id PK
        varchar name UK
        varchar slug UK
    }
    product {
        bigint id PK
        varchar sku UK
        varchar name
        varchar slug UK
        text description
        integer priceCents
        varchar currency
        integer stock
        integer reservedStock
        decimal averageRating
        integer ratingCount
        bigint brand_id FK
        bigint category_id FK
        integer weightGrams
        integer lengthMm
        integer widthMm
        integer heightMm
        timestamp createdAt
        timestamp updatedAt
    }
    product_image {
        bigint id PK
        bigint product_id FK
        text url
        varchar alt
        integer sortOrder
    }
    laptop_details {
        bigint product_id PK
        integer ramGb
        integer storageGb
        integer displayWidthMm
        integer displayHeightMm
    }
    desktop_details {
        bigint product_id PK
        varchar cpuModel
        integer ramGb
        integer storageGb
        varchar gpuModel
        integer psuWattage
        varchar formFactor
    }
    monitor_details {
        bigint product_id PK
        double sizeInches
        integer resolutionWidth
        integer resolutionHeight
        integer refreshRateHz
        varchar panelType
    }
    carts {
        bigint id PK
        bigint user_id FK
        timestamp createdAt
        timestamp updatedAt
    }
    cart_items {
        bigint id PK
        bigint cart_id FK
        bigint product_id FK
        integer quantity
        timestamp createdAt
        timestamp updatedAt
    }
    orders {
        bigint id PK
        varchar orderAccessToken UK
        varchar orderAccessTokenHash UK
        bigint user_id FK
        integer totalCents
        varchar currency
        varchar status
        varchar paymentStatus
        timestamp processedAt
        timestamp deliveredAt
        boolean customerConfirmedDelivery
        text customerFirstName
        text customerLastName
        text customerEmail
        text customerPhone
        text shippingAddress
        text shippingPostalIndex
        text deliveryMethod
        text parcelMachine
        varchar stripeSessionId
        varchar stripePaymentIntentId
        timestamp createdAt
        timestamp updatedAt
    }
    reviews {
        bigint id PK
        bigint product_id FK
        bigint user_id FK
        integer rating
        varchar title
        text body
        integer helpfulCount
        integer unhelpfulCount
        timestamp createdAt
        timestamp updatedAt
    }
    review_votes {
        bigint id PK
        bigint review_id FK
        bigint user_id FK
        boolean helpful
        timestamp createdAt
    }
    order_items {
        bigint id PK
        bigint order_id FK
        bigint product_id FK
        integer quantity
        integer priceCents
        varchar currency
        timestamp createdAt
        timestamp updatedAt
    }
```

### Table Descriptions

#### `users`
Stores user account information including authentification credentials. Supports both traditional email/password authentification and OAuth2 providers (Google). The `passwordHash` field is nullable to accommodate OAuth users who do not have a password. User profile fields (`firstName`, `lastName`, `phoneNumber`) and 2FA secret are encrypted at rest. Password reset tokens are stored encrypted, and deterministic token hashes are stored for lookup.

#### `refresh_tokens`
Manages JWT refresh tokens for maintaining user sessions. Each token is linked to a user and has an expiration timestamp. Refresh tokens are stored encrypted, while a deterministic token hash is stored and used for lookups/revocation. Tokens can be revoked individually, allowing users to log out from specific devices or sessions.

#### `brand`
Contains product brand information. Each brand has a unique name and slug (slug = URL-friendly identifier) used for filtering and navigating in the product catalogue.

#### `category`
Stores product categories (e.g., Laptops, Desktops, Monitors). Each category has a unique name and a unique slug used for organizing products and generating category-specific pages.

#### `product`
Main product table with core product information. Stores pricing in cents to avoid decimal precision issues in finances. Includes stock management (`stock`), reserved stock during checkout (`reservedStock`), ratings, and physical measurements. Each product belongs to one brand and one category. Category-specific details are stored in separate detail tables (laptop_details, desktop_details, monitor_details).

#### `product_image`
Stores image URLs and metadata for products. Each image is associated with a product and has a `sortOrder` field to control the display sequence in product galleries. Supports alt text for accessibility.

#### `laptop_details`
Category-specific details for laptop products. Uses a shared primary key with the `product` table (one-to-one relationship). Contains laptop-specific attributes like RAM, storage, and display dimensions.

#### `desktop_details`
Category-specific details for desktop computer products. Uses a shared primary key with the `product` table. Stores desktop-specific specifications including CPU, GPU, RAM, storage, PSU wattage, and form factor.

#### `monitor_details`
Category-specific details for monitor products. Uses a shared primary key with the `product` table. Contains monitor-specific attributes such as screen size, resolution, refresh rate, and panel type (IPS, VA, TN, OLED).

#### `carts`
One cart per user. Stores the users shopping cart. Each user has at most one cart (one-to-one with users). Cart line items are stored in `cart_items`.

#### `cart_items`
Line items in a shopping cart. Each row links a product to a cart with a quantity. Supports multiple items per cart and quantity updates. Timestamps track when items were added or updated.

#### `orders`
Stores placed orders (after checkout). Each order has a unique `orderAccessToken` for guest order lookup (e.g. link in email). The token itself is stored encrypted, and `orderAccessTokenHash` is used for deterministic lookup. Links to a user when logged in (nullable for guest checkout). Contains order total, currency, status (`PENDING_PAYMENT`, `PAID`, `PROCESSED`, `CANCELED`, `EXPIRED`), payment status, and optional `processedAt` when shipped. Customer and shipping data (name, email, phone, address, delivery method, parcel machine) are stored encrypted. Stripe identifiers (`stripeSessionId`, `stripePaymentIntentId`) are stored for payment reconciliation.

#### `order_items`
Line items of an order. Each row links a product to an order with quantity and a snapshot of `priceCents` at checkout time, so historical order totals remain correct even if product prices change later.

#### `reviews`
Customer product reviews. Each review belongs to one user and one product, stores a rating plus optional title/body text, and keeps cached helpful/unhelpful counters for fast UI reads. The schema enforces one review per user per product.

#### `review_votes`
Per-user helpful/unhelpful votes on reviews. Each vote links a user to a review and stores whether the vote is helpful (`true`) or unhelpful (`false`). The schema enforces one vote per user per review.

### Key Relationships

- **Users -> Refresh Tokens**: One-to-many. A user can have multiple active refresh tokens (for different devices/sessiones).
- **Users -> Carts**: One-to-one. Each user has at most one cart.
- **Users -> Orders**: One-to-many. A user can place many orders (user_id is nullable for guest checkout).
- **Users -> Reviews**: One-to-many. A user can write multiple reviews.
- **Users -> Review Votes**: One-to-many. A user can vote on multiple reviews.
- **Brand -> Product**: One-to-many. Each product belongs to one brand.
- **Category -> Product**: One-to-many. Each product belongs to one category.
- **Product -> Product Image**: One-to-many. Each product can have multiple images.
- **Product -> Detail Tables**: One-to-one. Each product can have details in one of the detail tables (laptop_details, desktop_details, monitor_details) based on its category. The detail tables use shared primary keys with the product table.
- **Product -> Reviews**: One-to-many. Each product can have multiple reviews.
- **Review -> Review Votes**: One-to-many. Each review can have multiple votes.
- **Carts -> Cart Items**: One-to-many. Each cart contains multiple cart items; each cart item references one product.
- **Orders -> Order Items**: One-to-many. Each order contains multiple order items; each order item references one product and stores a price snapshot.





















<br>
<br>

## Database Scalability & Growth Support

PostgreSQL 16 provides robust scalability features that support Wolfram Electronics groewth from a small startup to a large-scale e-commerce platform.

### Key Scalability Features

**Vertical Scaling (Scale Up)**
- **MVCC**: Handles concurrent transactions without blocking, supporting peak shopping periods
- **Advanced Indexing**: Multiple index types (B-tree, GIN, GiST) enable fast product searches and faceted filtering with millions of products
- **Query Optimization**: Cost-based optimizer and parallel execution handle complex faceted search queries efficiently

**Horizontal Scaling (Scale Out)**
- **Read Replicas**: Distribute product browsing and search across multiple read-only replicas
- **Logical Replication**: Replicate specific tables to separate databases for search services or analytics
- **Partitioning**: Partition large tables (products, order history) by date or category for improved performance

**Performance & Reliability**
- **Connection Pooling**: Manage thousands of concurrent connections efficiently
- **Materialized Views**: Cache extpensive query results (faceted search, category aggregations)
- **Full-Text Search**: Built-in search capabilities for product discovery
- **ACID Compliance**: Ensuures transaction integrity for orders and payments
- **Point-in-Time Recovery**: Protect against data loss with continuous archiving

### Growth Path

- **Current (Small-Medium)**: Single instance with indexed foreign keys, unique constraints, and connection pooling
- **Medium-Large**: Add read replicas, materialized views, and table partitioning
- **Large Scale**: Logicall replication, advanced partitiioning, full-text search indexes, database-level connection pooling
- **Enterprise**: Multi-region replication, sharding, integration with specialized services (Elasticsearch, Redis)

The current schema uses `bigint` primary keys, indexed foreign keys, unique constraints, and normalized design to support billions of records and future partitioning strategies.



















<br>
<br>

## Performance Analysis Report

This chapter is completed with measured data from script-based k6 runs and Dockerized application services.

### Introduction

**Q: What was tested?**  
**A:** We tested how fast the backend responds when many users search for products at the same time. We increased the number of users (20, 100, 300, 600, and 1200) and measured speed, errors, and how many requests the system handled.

**Q: What is p95 latency?**  
**A:** p95 latency means: if we sort all response times from fastest to slowest, 95% of them are at or below this number. In simple words, it shows the "slow side" for normal users without focusing only on the very worst cases.

**Q: What is Throughput?**  
**A:** Throughput is how many requests the system can process in one second (req/s). Higher throughput means the system can handle more work at the same time.

**Q: What did we find out?**  
**A:** The system handled up to 600 concurrent users on the tested search endpoint while keeping p95 below 5 seconds. At 1200 users, many requests failed, so that level is not stable yet.

### 1) Executive Summary

- Overall release verdict: **Pass with constraints**. Read-path throughput is strong and p95 latency stays well below 5 seconds for tested stable ranges.
- Maximum concurrent users before p95 exceeds 5 seconds (measured): **not exceeded up to 600 concurrent users** for `GET /products/search` (p95 `1.73s`, error rate `2.81%`).
- Throughput at highest stable tested level (`<=5%` failed requests): **~559 req/s** at `600` users.
- Primary risk: at extreme load (`1200` users), backend starts rejecting/refusing a large share of requests (`70.56%` failed), making percentile latency less representative.

### 2) Objectives and Success Criteria (SLO Targets)

| Metric | Endpoint / Flow | Target | Result |
|--------|------------------|--------|--------|
| p95 latency | `GET /products/search` | `< 5000 ms` | `111.61 ms` (20 users), `399.84 ms` (100), `1671.44 ms` (300), `1728.10 ms` (600) |
| Throughput | `GET /products/search` | maximize without breaching p95/error constraints | `335.99 req/s` (20), `509.28 req/s` (100), `394.16 req/s` (300), `559.30 req/s` (600) |
| Error rate | `GET /products/search` | `< 5%` | `0.00%` (20), `0.00%` (100), `0.09%` (300), `2.81%` (600) |
| Threshold finding | concurrent users before p95 > 5s | required | **>= 600 users** (5s p95 not crossed in stable envelope) |
| Saturation indicator | extreme-load failure mode | identify bottleneck onset | at `1200` users: `70.56%` failed requests, max response `15.89s` |
| Data integrity | oversell incidents under concurrency | `0` | validated by dedicated concurrency scripts (`test/`) |

### 3) System Under Test

| Item | Value |
|------|-------|
| Test Date | `2026-03-04` |
| Runtime | Docker (`wolfram-electronics/compose.yaml`) |
| Services Included | `frontend`, `backend`, `db`, `rabbitmq`, `test-server` |
| Excluded Components | External production infrastructure/APM |
| Seed/Data Baseline | Local seeded catalog data as provided by app startup process |

### 4) Test Environment

| Item | Value |
|------|-------|
| Host Machine / CPU / RAM | MSI Thin GF63 12UC, Intel i5-12450H (8 cores / 12 threads), ~16 GB RAM |
| OS | Windows 11 Home (`10.0.26200`) |
| Container Limits | No explicit CPU/RAM limits configured in compose |
| PostgreSQL Version / Config Notes | PostgreSQL 16 container, default local configuration |
| Network Conditions | Local Docker bridge/network on development machine |

### 5) Workload Model

- Traffic mix for threshold analysis: single endpoint stress/load on `GET /products/search`.
- Concurrent users tested: `20`, `100`, `300`, `600`, and exploratory saturation at `1200`.
- Request profile: constant users (`constant-vus`) per scenario.
- Test duration: `20s` per scenario (`15s` for 1200-user saturation probe).

### 6) Methodology

- Warm-up policy: first low-concurrency run validates environment stability.
- Measured runs for threshold table: one captured run per concurrency step in this cycle (repeat recommended in CI/nightly).
- Tooling: k6 scripts in `perf/k6`, Dockerized services, summary exports in local `perf/results/`.
- Percentiles reported: p50 / p90 / p95 (k6 defaults shown in summaries).
- Aggregation method: direct extraction from k6 summary JSON per scenario.

### 7) Results

#### 7.1 Concurrency threshold table (`GET /products/search`)

| Concurrency (users) | p95 latency | Max latency | Throughput (req/s) | Error rate | 5s criterion |
|---------------------|-------------|-------------|--------------------|------------|--------------|
| 20 | 111.61 ms | 706.19 ms | 335.99 | 0.00% | Pass |
| 100 | 399.84 ms | 1092.56 ms | 509.28 | 0.00% | Pass |
| 300 | 1671.44 ms | 4170.99 ms | 394.16 | 0.09% | Pass |
| 600 | 1728.10 ms | 3271.22 ms | 559.30 | 2.81% | Pass |
| 1200 (saturation probe) | 540.26 ms* | 15891.99 ms | 1378.70 | 70.56% | Not reliable |

\*At 1200 users the p95 value is not representative of healthy latency due very high immediate failures (`connection refused` and non-200 responses). Saturation is determined by failure rate, not p95 alone.

#### 7.2 Required finding: max users before >5s response time

- Based on measured stable scenarios, the system supports **at least 600 concurrent users** on the search endpoint before p95 crosses 5 seconds.
- A hard p95 crossing point above 5 seconds was **not reached** before the system entered failure-dominated behavior.

### 8) Scalability and Stability

| Test Type | Target Load | Duration | Outcome | Notes |
|-----------|-------------|----------|---------|-------|
| Load test | 20 -> 600 users | 20s/step | Pass | p95 remains < 2s, error rate < 5% |
| Stress test | 1200 users | 15s | Fail (expected under stress) | 70.56% failures, max latency > 15s |
| Soak test | Not executed in this cycle | - | Pending | Recommended: 60+ min at 300 users |
| Spike test | Not executed in this cycle | - | Pending | Recommended: rapid jump 100 -> 800 users |

### 9) Bottlenecks and Root Cause Notes

- Primary bottleneck candidate: backend request acceptance capacity under extreme parallelism (connection refusals begin at very high VU counts).
- Secondary bottleneck candidate: DB connection pool / thread-pool pressure causing increased failures before p95 reaches 5s.
- Observed behavior indicates throughput can increase under stress while successful-response quality degrades, so error-rate gating is essential.

### 10) Recommendations and Action Plan

| Priority | Action | Expected Impact | Owner | Target Date |
|----------|--------|-----------------|-------|-------------|
| High | Tune backend and DB pool limits (thread pool, connection pool), then repeat 600-1200 VU sweep | Reduce refusal/failure rate at high concurrency | Backend team | Next performance cycle |
| High | Add CI perf smoke (`20/100` VU) + nightly stress (`300/600`) with artifact retention | Early regression detection and auditable trends | DevOps | Next sprint |
| Medium | Add explicit pass criteria: `p95 < 5s` and `error_rate < 5%` to report tables/scripts | Improves comparability across runs | QA | Immediate |
| Medium | Run soak and spike scenarios and append results to this chapter | Better production readiness confidence | QA/Backend | Next sprint |
| Low | Add container resource telemetry snapshots (CPU/RAM/DB stats) for each run | Faster root-cause analysis | Platform | Backlog |

### 11) Limitations

- Local Docker measurements may differ from production infrastructure behavior.
- Results are valid only for the tested dataset and workload model.
- External third-party systems may introduce variability not captured here.

### 12) Supporting Evidence: Concurrency Integrity Tests

Concurrency tests (documented in detail in `TESTING-README.md`) are treated here as supporting evidence for data integrity under contention, not as the full performance report.



### 13) Reproducibility

1. Start environment with `docker compose up -d`.
2. Run k6 scripts from `perf/k6/` (see `TESTING-README.md`) and export summary files into `perf/results/`.
3. Use exported summaries to fill p50/p95/p99, throughput, and error-rate values in this chapter.
4. Run concurrency validation scenarios via the test dashboard (`http://localhost:3001`) or test scripts, and fill the supporting integrity subsection.
5. Store raw output artifacts (logs/screenshots/exports) alongside the report revision.

<br>
<br>

## Potential Bottlenecks and Solutions

This section summarizes likely bottlenecks based on the current measured results and maps each one to practical mitigation options.

### 1) Reserve endpoint under sustained load (`POST /orders/reserve`)

**What we observed**
- In the latest reserve performance run, status-check failures were ~`99.97%`.
- "All responses" latency stayed low, while "expected responses only" latency was much higher.

**Implication**
- Under this workload profile, the endpoint quickly shifts into responses outside the accepted success/conflict set.
- The measured reserve throughput mostly reflects handling of non-accepted responses, not stable success-path reserve performance.

**Potential solutions**
- Add response-status distribution tracking in the k6 script (separate counts for `201`, `200`, `409`, `4xx`, `5xx`).
- Split reserve testing into two explicit profiles:
  - **Success-path profile** (low contention, mostly successful reserves)
  - **Contention profile** (high contention, expected business rejections/conflicts)
- Define and document separate SLOs for success-path latency vs contention behavior.

### 2) Product endpoint stability at very high request rate

**What we observed**
- `GET /products/{slug}` achieved high throughput with low latency, but showed a small non-zero failure rate.

**Implication**
- Baseline read performance is strong, but occasional instability may appear under high sustained request volume.

**Potential solutions**
- Capture exact failure status codes and error categories in future runs.
- Correlate failed requests with backend logs during load windows.
- Repeat tests with multiple slugs and query patterns to rule out data-dependent edge cases.

### 3) Observability depth in current performance workflow

**What we observed**
- Current report captures latency/throughput/error metrics, but lacks CPU, memory, DB query timing, and lock metrics.

**Implication**
- Symptoms are visible, but root-cause identification is slower.

**Potential solutions**
- Collect host/container resource snapshots per run.
- Add DB-side observability for slow queries and lock contention during reserve tests.
- Keep timestamped raw artifacts in `perf/results/` for trend analysis and auditability.

### 4) Checkout session creation latency (`POST /orders/checkout`)

**What we observed**
- A seeded-order checkout baseline run (`orderId=51`) completed with a successful status check.
- Measured request duration was ~`4561.50 ms` (single request sample).

**Implication**
- Checkout session creation is materially slower than read-only catalogue endpoints, which is expected for payment/session orchestration.
- Current result is baseline-only; one sample cannot establish stable percentiles.

**Potential solutions**
- Run at least 3 measured checkout samples (plus one warm-up) and average values before finalizing report targets.
- Track external dependency timing separately (e.g., Stripe session creation duration) to identify where latency is spent.
- Keep separate SLO buckets for read endpoints vs payment/checkout endpoints.

<br>
<br>

## Stripe Integration

Stripe is the payment provider used for accepting card payments at checkout. The application does not handle card data directly; customers are redirected to Stripe’s hosted Checkout page to pay, which keeps the platform out of scope for PCI compliance.

### Why Stripe?

- **Secure payments**: Card details are entered and processed by Stripe; the backend never sees card numbers.
- **Checkout Sessions**: Stripe Checkout provides a ready-made payment page (success/cancel URLs, email, line items).
- **Webhooks**: Stripe notifies the backend when a payment succeeds, fails, or a session expires, so order status and stock stay in sync even if the user closes the browser.
- **Refunds**: When a customer cancels a paid order, the backend creates a refund via the Stripe API.

### How It’s Implemented

**1. Checkout flow**

1. User reserves cart items (`POST /orders/reserve`); an order is created in `PENDING_PAYMENT` and stock is reserved.
2. User fills the checkout form (contact, shipping) and submits.
3. Backend creates a Stripe Checkout Session (`POST /orders/checkout`) with line items, total, success/cancel URLs, and `client_reference_id` = order ID. It stores `stripeSessionId` and `stripePaymentIntentId` on the order.
4. Frontend receives the session URL and redirects the user to Stripe’s hosted page.
5. User pays on Stripe. On success, Stripe redirects to `FRONTEND_URL/checkout/success?session_id={CHECKOUT_SESSION_ID}`; on cancel, to `FRONTEND_URL/checkout/cancel`. The frontend stores the session ID in `sessionStorage` before redirect so the cancel page can call the cancel API if the user abandons checkout.

**2. Webhooks**

The backend exposes a **public** endpoint (no JWT): `POST /orders/webhook`. Stripe sends events with a signature; the backend verifies it using `STRIPE_WEBHOOK_SECRET` and then:

- **`checkout.session.completed`** (with payment status `paid`): Marks the order as `PAID`, decreases product stock, releases reserved stock, clears the user’s cart (if logged in), and sends the order confirmation email.
- **`checkout.session.expired`**: Marks the order as `EXPIRED`, releases reserved stock, and publishes a status update.
- **`payment_intent.payment_failed`**: Releases reserved stock for the order, and can trigger failure notifications.

Webhooks are the source of truth for payment success so that orders are updated even if the user never hits the success URL.

**3. Cancellation and refunds**

- **Before payment**: User can cancel from the cancel page or by calling `POST /orders/cancel?sessionId=...`. Backend marks the order `CANCELED` and releases reserved stock.
- **After payment**: User cancels from “My Orders” (`POST /orders/{id}/cancel` or by token). Backend calls Stripe’s Refund API for the stored `stripePaymentIntentId`, then marks the order canceled and restores product stock.

**4. Where Stripe IDs are stored**

Each order stores:

- **`stripeSessionId`**: Used to look up the order when the user cancels from the cancel page and for webhook correlation.
- **`stripePaymentIntentId`**: Used for refunds and for `payment_intent.payment_failed` handling.

These fields are not encrypted so they can be used for API lookups.

### Configuration

Set these in the backend environment (e.g. `/wolfram-electronics/backend/.env` or Docker):

- **`STRIPE_SECRET_KEY`**: Secret key from the [Stripe Dashboard](https://dashboard.stripe.com/apikeys) (use test key `sk_test_...` for development).
- **`STRIPE_WEBHOOK_SECRET`**: Signing secret for the webhook endpoint. In development, use the Stripe CLI (`stripe listen --forward-to localhost:8080/api/orders/webhook`) and set `STRIPE_WEBHOOK_SECRET` to the secret it prints.

The webhook endpoint (`/api/orders/webhook`) must be publicly reachable by Stripe and is explicitly allowed in Spring Security without authentication.



























<br>
<br>

## RabbitMQ Integration

RabbitMQ is a message broker used for **asynchronous payment status updates**. When an order’s payment status changes (paid, expired, failed, or canceled), the backend publishes a message to RabbitMQ instead of handling downstream actions directly.

### Role in the System

- **Publisher**: The `OrderServiceImpl` publishes a `PaymentStatusUpdateMessage` to the `payment.status.exchange` (topic exchange) whenever:
  - A payment succeeds (`checkout.session.completed`)
  - A checkout session expires (`checkout.session.expired`)
  - A payment fails (`payment_intent.payment_failed`)
  - A user cancels an order (before or after payment)

- **Consumer**: The `PaymentStatusConsumer` listens on the `payment.status.queue` and receives these messages. Currently it logs them; it can be extended to:
  - Update analytics or reporting systems
  - Send data to external systems (CRM, ERP)
  - Trigger other workflows
  - Log to a data warehouse
  - Integrate with monitoring or alerting

### Why RabbitMQ?

- **Decoupling**: Payment processing does not block on or depend on downstream consumers. If analytics or external systems are slow or unavailable, payment completion still succeeds.
- **Reliability**: Messages are persisted in the queue until consumed. If the consumer is temporarily down, messages are not lost.
- **Extensibility**: New consumers can subscribe to the same exchange without changing the order service. Multiple systems can react to payment events independently.

The RabbitMQ Management UI is available at `http://localhost:15672` (credentials: `wolfram` / `wolfram`) when running via Docker.



























<br>
<br>

## Encryption

Sensitive data is protected with two complementary mechanisms:

- **Field encryption at rest (AES-256-GCM)** for sensitive values that do not need direct SQL equality lookup.
- **Deterministic hash-based lookup (HMAC-SHA256)** for token-based flows where equality lookup is required.

This protects personally identifiable information (PII), 2FA secrets, and token values stored in the database.

### Encrypted Fields

The following `Order` fields are encrypted before being written to the database:

| Field | Description |
|-------|-------------|
| `customerFirstName` | Customer first name |
| `customerLastName` | Customer last name |
| `customerEmail` | Customer email address |
| `customerPhone` | Customer phone number |
| `shippingAddress` | Shipping address (normalized Estonian address) |
| `shippingPostalIndex` | Postal code |
| `deliveryMethod` | Selected delivery method |
| `parcelMachine` | Parcel machine identifier (if applicable) |
| `orderAccessToken` | Guest order access token (email link token) |

The following `User` fields are encrypted before being written to the database:

| Field | Description |
|-------|-------------|
| `firstName` | User first name |
| `lastName` | User last name |
| `phoneNumber` | User phone number |
| `twoFactorSecret` | TOTP shared secret for 2FA |
| `resetToken` | Password reset token value |

The following `RefreshToken` field is encrypted:

| Field | Description |
|-------|-------------|
| `token` | Raw JWT refresh token value |

**Note:** `stripeSessionId` and `stripePaymentIntentId` are **not** encrypted because they must remain searchable for Stripe webhook handling and order lookups.

### Hash-Based Lookup Fields

To support secure equality lookups without storing searchable plaintext tokens, the application also stores deterministic HMAC-SHA256 hashes for:

| Hash Field | Used For |
|------------|----------|
| `users.resetTokenHash` | Password reset token lookup |
| `refresh_tokens.tokenHash` | Refresh token lookup and revocation |
| `orders.orderAccessTokenHash` | Guest order lookup and cancellation by token |

In these flows, the incoming raw token is hashed in application code and compared against the hash column.

### How It Works

- **Encryption algorithm:** AES-256-GCM (confidentiality and integrity)
- **Lookup hash algorithm:** HMAC-SHA256 (deterministic equality lookup)
- **Storage format:** Encrypted values are stored as `ENC:` + Base64(IV + ciphertext + tag)
- **Transparent to application code:** A JPA `AttributeConverter` encrypts on persist and decrypts on load
- **Backward compatibility:** Values without the `ENC:` prefix are returned as-is (legacy plaintext)

### Tradeoffs: Encryption vs. Query Capability

Because order fields like customer name, email, phone, and shipping address are encrypted at the database level, **SQL queries cannot search, filter, or sort by these fields**. Encrypted ciphertext will not match a plaintext search term in a `WHERE` or `LIKE` clause.

This means the **Staff Order Management** endpoint (`GET /admin/orders`) returns all orders in a single request, with the data decrypted by JPA on load. All searching, filtering, sorting, and pagination happens **client-side** in the browser. This is a deliberate architectural tradeoff:

| | Advantage | Disadvantage |
|---|-----------|--------------|
| **Current approach** (client-side filtering) | Staff can search orders by customer name, email, phone, and all other encrypted fields | All orders must be loaded into memory at once; not ideal for very large datasets (tens of thousands of orders) |
| **Alternative** (server-side filtering) | Efficient pagination and filtering at the database level | Cannot search by any encrypted field; staff would only be able to filter by non-encrypted fields like order ID, status, and date |

For a small-to-medium order volume (up to a few thousand orders), the current approach works well. If the store scales to tens of thousands of orders, potential solutions include:

- **Searchable encryption** (e.g., deterministic encryption for exact-match lookups)
- **A separate search index** (e.g., Elasticsearch) that stores decrypted data in a secured, access-controlled environment
- **Hybrid approach**: Server-side filtering by non-encrypted fields (status, date range) to reduce the dataset, then client-side search within the smaller result set

### Configuration

Set the encryption key via environment variable:

```bash
export ENCRYPTION_KEY="<base64-encoded-32-byte-key>"
```

Generate a key with:

```bash
openssl rand -base64 32
```

If `ENCRYPTION_KEY` is not set, a dev-only key is used (with a startup warning). **Always set a proper key in production.**

### Migration

To encrypt existing plaintext order data (one-time migration):

```properties
encryption.migrate-on-startup=true
```

Run the application once, then set back to `false`.

### Key Rotation

Key rotation requires a migration: decrypt with the old key, re-encrypt with the new key. See `wolfram-electronics/backend/ENCRYPTION.md` for details.














<br>
<br>

## PCI DSS Compliance

**PCI DSS** (Payment Card Industry Data Security Standard) is a set of security standards for organizations that handle cardholder data. Compliance is mandatory for merchants who process, store, or transmit credit card information.

### Why Sensitive Payment Data Should Not Be Stored on Application Servers

Cardholder data-including the **Primary Account Number (PAN)**, cardholder name, expiration date, and **CVV/CVC**-is highly sensitive. Storing it on your own servers creates significant risk and obligation:

- **Breach exposure:** A compromised application or database can expose millions of card numbers, leading to fraud, fines, and reputational damage.
- **Scope of compliance:** If you store, process, or transmit card data, your entire environment (servers, databases, networks, access controls) falls under PCI DSS. That means audits, penetration testing, and strict technical and operational controls.
- **Liability:** Merchants who store card data assume full responsibility for securing it. A single misconfiguration can invalidate compliance.

The recommended approach is to **never touch card data**. Use a PCI-compliant payment provider that hosts the payment form and processes cards on their infrastructure. Your application then receives only non-sensitive identifiers (e.g. payment intent IDs) and confirmation of success or failure.

### How This Application Achieves PCI DSS Compliance

Wolfram Electronics is designed so that **card data never reaches the application**. The system stays out of scope for the most burdensome PCI DSS requirements:

1. **Stripe Checkout (hosted payment page):** Customers are redirected to Stripe’s hosted Checkout page to enter card details. Card numbers, CVV, and expiry are entered only on Stripe’s domain and never sent to our servers.

2. **No card data stored:** The application does not store PAN, CVV, expiration date, or full magnetic-stripe data. The database holds only:
   - `stripeSessionId` and `stripePaymentIntentId` (opaque identifiers for webhooks and refunds)
   - Order totals, quantities, and product references
   - Customer and shipping data (encrypted at rest; see [Encryption](#encryption))

3. **Webhooks for confirmation:** Payment success is confirmed via Stripe webhooks, not by handling card data. The backend receives events such as `checkout.session.completed` and updates order status accordingly.

4. **Encryption of stored PII:** Customer names, email, phone, shipping address, and selected user profile fields are encrypted at rest with AES-256-GCM, reducing exposure if the database is compromised.

By delegating card handling to Stripe and avoiding storage of sensitive authentication data (SAD), the application minimizes its PCI DSS scope and relies on Stripe’s certified compliance for card processing.













<br>
<br>

## CIA Principles

The **CIA triad** is a core information-security model used to evaluate how well a system protects data and services:

- **Confidentiality**: only authorized users and systems can access sensitive data.
- **Integrity**: data remains accurate, consistent, and protected from unauthorized modification.
- **Availability**: systems and data remain accessible and usable when needed.

### How This Project Adheres to CIA

#### Confidentiality

- **Authentication and authorization**: JWT-based authentication, role-based access for staff/admin endpoints, and optional/mandatory 2FA depending on role.
- **Encryption at rest**: Sensitive user and order fields are encrypted with AES-256-GCM using JPA converters.
- **Secure token handling**: Refresh tokens, reset tokens, and guest order tokens use encrypted storage plus deterministic HMAC hashes for secure lookups.
- **Payment data minimization**: Card data never reaches this application; Stripe-hosted Checkout keeps PAN/CVV off project infrastructure.

#### Integrity

- **Relational constraints and mappings**: Foreign keys, unique constraints, one-to-one shared keys for detail tables, and entity relationships preserve valid structure.
- **Transactional order flow**: Stock reservation/release and order status transitions enforce business rules across checkout lifecycle events.
- **Verified payment events**: Stripe webhook signatures are validated before payment state changes are applied.
- **Traceability fields**: Created/updated timestamps on core entities improve auditability of data changes.

#### Availability

- **Containerized deployment**: Docker Compose setup and health checks make environments reproducible and easier to recover.
- **Durable persistence**: PostgreSQL ACID guarantees and persistent volumes protect data across restarts.
- **Asynchronous messaging**: RabbitMQ decouples payment status propagation from request/response paths to reduce blocking.
- **Scalable API pattern**: Stateless JWT authentication supports horizontal scaling of backend instances.

<br>
<br>

## Semantic HTML & Accessibility

Semantic HTML means using elements that describe the meaning of content, not just its visual layout. Instead of relying only on generic `div`/`span` containers, semantic tags like `header`, `nav`, `main`, `section`, `article`, `form`, `label`, and `button` help browsers and assistive technologies understand page structure.

### Why It Matters

- **Screen reader support**: Landmarks and meaningful elements improve navigation for users with visual impairments.
- **Keyboard usability**: Native controls (for example `button` and properly labeled `input` fields) provide predictable keyboard behavior.
- **Maintainability**: Clear structure makes components easier to reason about, test, and extend.
- **SEO and machine readability**: Search engines and tools can better interpret page content hierarchy.

### How This Project Uses Semantic HTML

The frontend already uses semantic HTML in key areas:

- **Layout and navigation**: `header` and `nav` are used in the top navigation component, and page content is wrapped in `main`.
- **Content structure**: Product and homepage content uses `section` and `article` to represent grouped content and individual cards.
- **Forms**: Checkout and contact flows use semantic `form` elements with `label` bindings (`htmlFor`) and native form controls.
- **Data presentation**: Staff management pages use semantic tables (`table`, `thead`, `tbody`, `th`) for tabular order/user data.

This approach improves accessibility today and provides a solid baseline for future accessibility enhancements. 

<br>
<br>

## In-ADS Integration (Estonian Address Validation)

**In-ADS** (In-Aadress) is the official Estonian Address Data System provided by the Estonian Land Board (Maa-amet). This application integrates In-ADS to validate and normalize shipping addresses during checkout.

### Why In-ADS?

- **Official data source**: In-ADS contains all registered Estonian addresses, ensuring customers can only enter valid delivery locations
- **Autocomplete**: As the user types, matching addresses are suggested, reducing errors and improving UX
- **Normalized format**: Selected addresses are returned in a standardized format with components (street, house number, city, postal code) already parsed
- **Free to use**: The service is provided free of charge by the Estonian government

### How It is Implemented

**1. Script loading**

When the customer selects "Courier delivery" at checkout, the application dynamically loads the In-ADS JavaScript widget from:
```
https://inaadress.maaamet.ee/inaadress/js/inaadress.min.js
```

**2. Address input**

The widget replaces the standard address input field with an autocomplete-enabled search box. As the customer types, In-ADS queries the national address database and displays matching addresses.

**3. Address selection**

When the customer selects an address from the suggestions:
- The full normalized address string is stored (e.g., "Tartu maakond, Tartu linn, Tartu linn, Riia tn 15")
- The postal code (sihtnumber) is extracted automatically
- The address is marked as valid, allowing checkout to proceed

**4. Validation**

The checkout form requires a valid In-ADS address for courier delivery. Manually typed addresses that dont match the national database are rejected with an error message prompting the user to select from the suggestions.

### Configuration

No configuration is required. The In-ADS widget is loaded from Maa-amet-s public CDN and works out of the box for Estonian addresses.

### More Information

- [In-ADS documentation](https://inaadress.maaamet.ee/)













<br>
<br>

##  Prerequisites

- **Docker Desktop** (Windows/Mac) or **Docker Engine + Docker Compose** (Linux)
- **Git** (For cloning the repository)









<br>
<br>

## Docker Containers

When you run `docker compose up -d`, the following containers are created. All services share a bridge network (`wolfram-network`) so they can communicate by service name.

### `db` (wolfram-postgres)

| Characteristic | Value |
|----------------|-------|
| **Image** | `postgres:16` |
| **Port** | `15432` -> 5432 (host -> container) |
| **Volume** | `db-data` (persistent PostgreSQL data) |
| **Health check** | `pg_isready -U wolfram` |

PostgreSQL 16 database. Stores all application data: users, products, orders, carts, etc. Uses a named volume so data persists across container restarts. The backend connects to it at `db:5432` (internal) or `localhost:15432` (from the host). 

**Reason:** Persistent relational storage for the e-commerce platform.

### `rabbitmq` (wolfram-rabbitmq)

| Characteristic | Value |
|----------------|-------|
| **Image** | `rabbitmq:3.13-management` |
| **Ports** | `5672` (AMQP), `15672` (Management UI) |
| **Credentials** | `wolfram` / `wolfram` |
| **Health check** | `rabbitmq-diagnostics ping` |

RabbitMQ message broker with the management plugin. Used for asynchronous messaging (e.g. payment status updates, notifications). The management UI is available at `http://localhost:15672`.

**Reason:** Decouples payment webhook processing from real-time UI updates and other async workflows.

### `backend` (wolfram-backend)

| Characteristic | Value |
|----------------|-------|
| **Build** | Multi-stage: Maven + Eclipse Temurin 21 |
| **Port** | `8080` |
| **Depends on** | `db`, `rabbitmq` (waits for health) |
| **Config** | `./backend/.env` |

Spring Boot REST API. Handles authentication, products, cart, orders, Stripe checkout, webhooks, and email. Connects to PostgreSQL and RabbitMQ. 

**Reason:** Core application logic and business rules.

### `frontend` (wolfram-frontend)

| Characteristic | Value |
|----------------|-------|
| **Build** | Multi-stage: Node 22 (Vite build) -> nginx 1.27-alpine |
| **Port** | `80` |
| **Depends on** | `backend` |
| **Volume** | `./frontend/nginx.conf` (mounted read-only) |

Serves the React SPA and proxies `/api` requests to the backend. Static assets are built at image build time with `VITE_API_URL=/api` so the browser calls the same origin; nginx forwards `/api` to `http://backend:8080/api`. 

**Reason:** Single entry point for users (http://localhost) and CORS-free API access.

### `pgadmin` (wolfram-pgadmin)

| Characteristic | Value |
|----------------|-------|
| **Image** | `dpage/pgadmin4:8` |
| **Port** | `5050` -> 80 |
| **Credentials** | `admin@example.com` / `admin` |

pgAdmin 4 web UI for managing the PostgreSQL database. Connect to `db` with host `db`, port `5432`, user `wolfram`, password `wolfram`, database `wolframdb`. 

**Reason:** Development and debugging; inspect tables, run queries, manage schema.

### `test-server` (wolfram-test-server)

| Characteristic | Value |
|----------------|-------|
| **Image** | `node:22-alpine` |
| **Port** | `3001` -> 3000 |
| **Depends on** | `backend` |
| **Volume** | `../test` (test scripts and dependencies) |

Express.js server providing a web dashboard for running concurrency tests. Tests verify that the database locking mechanism prevents overselling when two users try to buy the same limited-stock product simultaneously.

**Dashboard URL:** http://localhost:3001

**Reason:** Concurrency tests require the real PostgreSQL database (not H2) to accurately test pessimistic locking behaviour. The web interface makes it easy to run tests and see results.






















<br>
<br>

##  Setup Instructions

### Setup

Docker handles all dependencies automatically.

1. **Clone the repository**:
   ```bash
   git clone https://gitea.kood.tech/jaanuslille/i-love-shopping3.git
   cd i-love-shopping3/wolfram-electronics
   ```
2. **In the folder /wolfram-electronics/backend/, create the file ".env"**:

Here is an example of what it should look like: 

   ```env
   # -------------------------------------------------------------------------------

   # Google OAuth2 Credentials:
   GOOGLE_CLIENT_ID=your-google-client-id
   GOOGLE_CLIENT_SECRET=your-google-client-secret

   # -------------------------------------------------------------------------------

   # CAPTCHA Secret Key
   RECAPTCHA_SECRET_KEY=your-recaptcha-secret-key

   # -------------------------------------------------------------------------------

   # Email Configuration for password reset emails: 
   # These are for SMTP email sending
   SPRING_MAIL_USERNAME=your-email@gmail.com
   SPRING_MAIL_PASSWORD=your-app-password

   # -------------------------------------------------------------------------------

   # Frontend URL for CORS configueration
   # Default is http://localhost for Docker Setup
   FRONTEND_URL=http://localhost

   # -------------------------------------------------------------------------------

   # These are for Stripe: 
   STRIPE_SECRET_KEY=your-stripe-secret-key
   STRIPE_WEBHOOK_SECRET=your-stripe-webhook-secret

   # -------------------------------------------------------------------------------

   # Optional: Override default database connection
   # These are already set in compose.yaml, but you can override if needed
   # SPRING_DATASOURCE_URL=jdbc:postgresql://db:5432/wolframdb
   # SPRING_DATASOURCE_USERNAME=wolfram
   # SPRING_DATASOURCE_PASSWORD=wolfram

   # -------------------------------------------------------------------------------
   ```
We will replace some of the data here sooon. 

3. **In the folder "/wolfram-electronics/frontend/", create the file ".env"**:

Here is an example of what it should look like: 

   ```env
   # -------------------------------------------------------------------------------
   VITE_API_URL=http://localhost:8080/api
   VITE_RECAPTCHA_SITE_KEY=ourcaptschasitekey
   # -------------------------------------------------------------------------------
   ```
We will replace some of the data here sooon. 

4. **Set up Google OAuth2 service** (for "Sign in with Google"):
   
   1. Go to [Google Cloud Console](https://console.cloud.google.com/)
   2. Create a new project or select an existing one
   3. Enable the **Google+ API**:
      - Navigate to "APIs & Services" -> "Library"
      - Search for "Google+ API" and enable it
   4. Create OAuth 2.0 credentials:
      - Go to "APIs & Services" -> "Credentials"
      - Click "Create Credentials" -> "OAuth client ID"
      - If prompted, configure the OAuth consent screen:
        - Choose "External" user type
        - Fill in the required information (app name, support email, etc.)
        - Add your email to test users if needed
      - For application type, select "Web application"
      - Add authorized redirect URIs:
        - `http://localhost/api/login/oauth2/code/google`
      - Click "Create"
   5. After creating, you will see your **Client ID** and **Client Secret** - keep these handy for the next step

5. **Copy Google OAuth2 credentials to the backend `.env` file**:
   
   Open the file `/wolfram-electronics/backend/.env` and replace the placeholder values:
   - Copy the **Client ID** string and paste it as the value for `GOOGLE_CLIENT_ID=`
   - Copy the **Client Secret** string and paste it as the value for `GOOGLE_CLIENT_SECRET=`
   
   Example:
   ```env
   GOOGLE_CLIENT_ID=123456789-abcdefghijklmnop.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-abcdefghijklmnopqrsštuvwõäöüxyzž
   ```

6. **Set up Google reCAPTCHA service** (for protection against the evil bot menace):
   
   
   1. Go to [Google reCAPTCHA Admin Console](https://www.google.com/recaptcha/admin)
   2. Click "Create" to register a new site
   
   3. Fill in the form:
      - **Label**: Enter a name for your site (e.g., "Wolfram Electronics")
      - **reCAPTCHA type**: Select "reCAPTCHA v2" -> "I am not a robot" Checkbox
      (Unless ofcource you are a robot)
      - **Domains**: Add your domain:
        - `localhost` 
   4. Accept the reCAPTCHA Terms of Service
   5. Click "Submit"
   6. After submission, you will see two keys:
      - **Site Key** - Keep this handy for the frontend `.env` file
      - **Secret Key** - Keep this handy for the backend `.env` file

7. **Copy reCAPTCHA credentials to the `.env` files**:
   
   **For the backend** (`/wolfram-electronics/backend/.env`):
   - Copy the **Secret Key** string and paste it as the value for `RECAPTCHA_SECRET_KEY=`
   
   **For the frontend** (`/wolfram-electronics/frontend/.env`):
   - Copy the **Site Key** string and paste it as the value for `VITE_RECAPTCHA_SITE_KEY=`
   
   Example backend `.env`:
   ```env
   RECAPTCHA_SECRET_KEY=6LcAbCdEfGhIjKlMnOpQrStUvWxYz1234567890
   ```
   
   Example frontend `.env`:
   ```env
   VITE_RECAPTCHA_SITE_KEY=6LcAbCdEfGhIjKlMnOpQrStUvWxYz1234567890
   ```

8. **Set up Google App Password service** (for Email functionality):
   
   1. Go to [Google Account App Passwords](https://myaccount.google.com/apppasswords)
   2. Sign in with the Google account you want to use for sending emails
   3. Enable 2-Step Verification (if you dont have it enabled yet):
      - Go to [Google Account Security](https://myaccount.google.com/security)
      - Enable "2-Step Verification" if its not already enabeled
      - App Passwords require 2-Step Verification to be active
   4. Create an App Password:
      - Return to [App Passwords page](https://myaccount.google.com/apppasswords)
      - Select "Mail" as the app type
      - Select "Other (Custom name)" as the device type
      - Enter a name like "Wolfram Electronics SMTP"
      - Click "Generate"
   5. Now you will see a 16-charachter password (e.g., `abcd efgh ijkl mnop`) - keep this handy for the next step
   6. Note the email address that youre using - keep it handy for the next step

9. **Copy email credentials to the backend `.env` file**:
   
   Open the file `/wolfram-electronics/backend/.env` and replace the placeholder values:
   - Copy your **Gmail address** and paste it as the value for `SPRING_MAIL_USERNAME=`
   - Copy the **16-character app password** ( remove any spaces ! ) and paste it as the value for `SPRING_MAIL_PASSWORD=`
   
   Example:
   ```env
   SPRING_MAIL_USERNAME=your-email@gmail.com
   SPRING_MAIL_PASSWORD=abcdefghijklmnop
   ```

10. **Set up Stripe** (for card payments at checkout):
   
   1. Go to [Stripe Dashboard](https://dashboard.stripe.com/) and create an account (or sign in)
   2. Get your API keys:
      - Navigate to [Developers -> API keys](https://dashboard.stripe.com/apikeys)
      - Copy the **Secret key** (starts with `sk_test_...` for test mode) and paste it as the value for `STRIPE_SECRET_KEY=` in `/wolfram-electronics/backend/.env`
   3. Install the [Stripe CLI](https://stripe.com/docs/stripe-cli) (required for local webhook forwarding)
   4. **Keep a PowerShell window open** with the Stripe listener running:
      ```powershell
      stripe listen --forward-to localhost:8080/api/orders/webhook
      ```
      This forwards Stripe webhook events to your local backend. The CLI will print a **webhook signing secret** (starts with `whsec_...`). Copy it and paste it as the value for `STRIPE_WEBHOOK_SECRET=` in `/wolfram-electronics/backend/.env`.
   
   **Important:** The Stripe listener must stay running whenever you use the application. If you close the PowerShell window, checkout payments will not be confirmed and orders will not update to "Paid".

11. **Start all services**:
   ```bash
   docker compose up -d
   ```

12. **Wait**:

   Docker is building the image file of the application. 
   So make yourself a cup of tea (or strong coffee) while we wait. 

13. **See if everything is OK**:

   Look over the project and see if you can find anything wrong, or anything not OK. 
   If something not OK, please tell me in Discord. 

14. **Close application**:

   To stop all Docker services, run:
   ```bash
   docker compose down
   ```
   
   This will stop and remove all containers. To also remove volumes (which will delete the database data), use:
   ```bash
   docker compose down -v
   ```
























<br>
<br>

## Usage Guide

### Accessing the Application

Once the services are running:

- **Frontend**: Open your browser and navigate to:
  - http://localhost

- **Backend API**: Available at:
  - http://localhost:8080/api

- **pgAdmin** (Database Management): http://localhost:5050
  - Email: `admin@example.com`
  - Password: `admin`

- **RabbitMQ Management** (Message broker UI): http://localhost:15672
  - Username: `wolfram`
  - Password: `wolfram`

- **Test Dashboard** (Concurrency tests): http://localhost:3001
  - Run tests to verify the system prevents overselling when multiple users buy the same product

- **Support / Contact page**: http://localhost/contact
  - Send support messages with optional file attachments

- **About page**: http://localhost/about
  - General informational page about the store

### User Authentication

#### Registration
1. Click on "Register" or navigate to the registration page
2. Fill in your details:
   - Email address
   - Password
   - First name
   - Last name
4. Submit the form
5. Youll be automatically logged in upon successful registration

#### Login
1. Click on "Login" or navigate to the login page
2. Enter your email and password
4. If 2FA is enabled for your account, you will be politely asked to enter the code from your authenticator app
5. Click "Sign In"

#### OAuth2 Login (Google)
1. Click on "Sign in with Google"
2. You willl be redirected to Google-s authentication page
3. Select your Google account
4. Grant permissions
5. You willll be redirected back and automatically logged in

#### Password Reset
1. Click on "Forgot Password" on the login page
2. Enter your email address
3. Check your email for a password reset link
4. Click the link and enter your new password

### Product Browsing

#### Browse by Category
- Navigate to category pages (Laptops, Desktops, Monitors)
- Products are displayed with pagination
- Use sorting options to organize products

#### Search Products
1. Start typing in the search bar in the header - after 2 characters, a dropdown appears with matching product suggestions showing thumbnails, brand names, and prices
2. Click a suggestion to go directly to that product, or press Enter / click "View all results" to see full search results
3. Use keyboard arrows to navigate suggestions and Enter to select
4. Apply filters on the search results page using the faceted search:
   - Filter by brand
   - Filter by price range
   - Filter by specifications
5. Results update dynamically as you apply filters

#### View Product Details
1. Click on any product to view details
2. See product images, specifications, and description
3. Add the product to your cart

#### Product Reviews
1. Scroll to the reviews section on a product detail page
2. Read customer ratings, review text, and helpfulness votes
3. If eligible (logged in and purchased product), leave your own rating/review
4. Edit or delete your own review later if needed
5. Mark other reviews as helpful/unhelpful

### Shopping Cart

1. **Add to Cart**: Click "Add to Cart" on any product page
2. **View Cart**: Navigate to the cart page to see all items
3. **Manage Items**: Update quantities or remove items
4. **Checkout**: Proceed to checkout (see [Checkout](#checkout) below)

### Checkout

Checkout supports both **guest checkout** (no account required) and **registered user checkout** (when logged in).

1. **Reserve items**: When you proceed to checkout, your cart items are reserved. Stock is held for you until you complete payment or the session expires. If some items are no longer available (e.g. another customer bought them), an unavailable-items popup will show; you can remove those items and continue with the rest.
2. **Fill in details**: Enter contact information (name, email, phone) and shipping address. For registered users, some fields are pre-filled.
3. **Pay with Stripe**: You are redirected to Stripe-s secure payment page. Enter your card details there.

**Stripe test card numbers** (for development/test mode):

| Result | Card Number | Description |
|--------|-------------|-------------|
| Success | `4242 4242 4242 4242` | Visa |
| Success | `5555 5555 5555 4444` | Mastercard |
| Success | `4000 0566 5566 5556` | Debit card |
| Decline | `4000 0000 0000 0002` | Card declined |
| Decline | `4000 0000 0000 9995` | Insufficient funds |

Use any name, any future expiry date and any 3-digit CVC. 

4. **Confirmation**: After successful payment, you are redirected to the success page. An order confirmation email is sent to the address you provided.

   **NOTE**: Currently the System is set up so that an Email is sent to your address even after unsuccessful transactions. 

5. **Guest orders**: If you checked out as a guest, use the link in the confirmation email to view or cancel your order.

6. **Cancel page behavior**: If checkout is canceled before payment completion, the cancel flow can trigger order cancellation and release reserved stock.

### Order Management

- **View My Orders**: Log in and navigate to "My Orders" (or Order Management) to see your order history. Filter by status and date.
- **Order Details**: Click an order to see items, totals, shipping info, and status.
- **Cancel Order**: You can cancel orders that have not yet been shipped (status PENDING_PAYMENT or PAID). Canceling a paid order triggers a refund via Stripe and sends a refund confirmation email.
- **Guest order lookup**: Use the link in your confirmation email, or visit the order lookup page and enter your order access token.
- **Order auto-processing**: Paid orders are automatically marked as PROCESSED (shipped) after a configurable delay (default 1 minute in development; configurable via `order.processing.minutes` in `application.properties`).
- **Order auto-delivery**: Processed orders are automatically marked as DELIVERED after a configurable delay (default 1 minute in development; configurable via `order.delivery.minutes` in `application.properties`).
- **Delivery confirmation**: After an order reaches `DELIVERED`, customers can confirm receipt from the delivery confirmation flow in the app.

### Account Management

1. **View Profile**: Navigate to your account page to see your information
2. **Enable 2FA**: Set up two-factor authentification for enhanced security
3. **Delete Account**: Remove your account (if you find better prices somewhere else)

### Support & Contact

1. Open the Contact page from the main navigation
2. Fill in subject, email, and message
3. Optionally attach files (for example screenshots or PDFs)
4. Submit the form; the message is sent to the configured support recipient

### Staff Workflows

Staff users (role-based) can access the **Staff Panel** routes under `/staff/*` after login. Depending on role permissions, available sections include:

- **Staff Management** (`ADMIN`)
- **Customer Management** (`ADMIN`, `CUSTOMER_MANAGER`)
- **Product Management** (`ADMIN`, `PRODUCT_MANAGER`)
- **Order Management** (`ADMIN`, `ORDER_MANAGER`)
- **Review Management** (`ADMIN`, `REVIEW_MANAGER`)
- **Sales / Support placeholders** (`ADMIN`, `SALES`, `SUPPORT`)












<br>
<br>

## System Configuration

### Environment Variables

The application uses environment variables for configuration. See `env.example` for all available options:

- **GOOGLE_CLIENT_ID** / **GOOGLE_CLIENT_SECRET**: For Google OAuth2 login
- **RECAPTCHA_SECRET_KEY**: For reCAPTCHA verification
- **STRIPE_SECRET_KEY** / **STRIPE_WEBHOOK_SECRET**: For Stripe payments (see [Stripe Integration](#stripe-integration))
- **ENCRYPTION_KEY**: Base64-encoded AES-256 key for encrypting order/customer data at rest (see [Encryption](#encryption))
- **SPRING_MAIL_USERNAME** / **SPRING_MAIL_PASSWORD**: For email functionality
- **SPRING_DATASOURCE_URL**: Database connection URL (default values are also provided)
- **SPRING_DATASOURCE_USERNAME**: Database username (default: `wolfram`)
- **SPRING_DATASOURCE_PASSWORD**: Database password (default: `wolfram`)

### JWT Configuration

JWT settings are configured in `application.properties`:
- Access token expiration: 30 minutes
- Refresh token expiration: 7 days

#### Understanding the JWT (JSON Web Token)

JWT is a compact, URL-safe token format used for securely transmitting information between parties. In this application, JWT-s are used for authentication, allowing users to access protected resources without repeatedly providing credentials.

A JWT consists of three parts separated by dots (`.`):

```
header.payload.signature
```

**1. Header**
The header typically contains two parts:
- **Type (`typ`)**: Indicates that this is a JWT token (usually set to "JWT")
- **Algorithm (`alg`)**: Specifies the signing algorithm used to create the signature (e.g., HS256, RS256)

Example header (Base64Url encoded):
```json
{
  "typ": "JWT",
  "alg": "HS256"
}
```

**2. Payload**
The payload contains the claims, which are statements about an entity (typically the user) and additional metadata. There are three types of claims:
- **Registered claims**: Standard claims defined in the JWT specification (e.g., `iss` - issuer, `exp` - expiration time, `sub` - subject)
- **Public claims**: Claims that can be defined at will by those using JWTs
- **Private claims**: Custom claims created to share information between parties

Example payload (Base64Url encoded):
```json
{
  "sub": "user123",
  "email": "user@example.com",
  "iat": 1516239022,
  "exp": 1516242622
}
```

**3. Signature**
The signature is created by taking the encoded header, encoded payload, a secret key (or private key), and the algorithm specified in the header, then signing them together. This ensures:
- **Integrity**: The token hasnt been tampered with
- **Authenticity**: The token was issued by a trusted party

The signature is created using the following formula:
```
HMACSHA256(
  base64UrlEncode(header) + "." + base64UrlEncode(payload),
  secret
)
```

**How JWT Works in This Application:**
1. User logs in with credentials (email/password or OAuth2)
2. Backend validates credentials and generates a JWT access token containing user information
3. Frontend stores the token (typically in memory or localStorage)
4. Frontend includes the token in the `Authorization` header for subsequent API requests: `Authorization: Bearer <token>`
5. Backend validates the token signature and extracts user information from the payload
6. If valid, the request is processed; if expired or invalid, the user must refresh or re-authenticate

**Security Considerations:**
- Access tokens have short expiration times (30 minutes) to limit exposure if compromised
- Refresh tokens are used to obtain new access tokens without re-authentication
- Tokens are signed with a secret key known only to the server
- Never expose the secret key in client-side code

### Database Configuration

- **Database**: PostgreSQL 16
- **Default Database**: `wolframdb`
- **Default User**: `wolfram`
- **Default Password**: `wolfram`
- **Port**: `15432`



















<br>
<br>

## Additional Notes

- The application uses Hibernate-s `ddl-auto=create` mode by default, witch will recreate the database schema and restart all data on startup. You can change this in `application.properties`.
- Initial data is seeded from `data.sql` on first startup.
- Access Tokens are stored in memory. 
- The frontend proxies API requests through Nginx.

<!-- ## License

MIT License*

*(This means that anyone can do anything they want with this)

Happy shopping 😊 -->








<br>
<br>

## License

MIT License*

*(This means that anyone can do anything they want with this)

Happy shopping 😊