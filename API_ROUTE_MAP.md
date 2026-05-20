# API Route Map

## Public store
- `GET /api/products`
  - Query: `category`, `type`, `featured`, `q`, `page`, `limit`, `status`
- `GET /api/products/[slug]`
- `GET /api/categories` (implemented)
- `GET /api/cart` (implemented)
- `POST /api/cart/items` (implemented)
- `PATCH /api/cart/items` (implemented)
- `DELETE /api/cart/items` (implemented)
- `POST /api/checkout` (implemented, Stripe session)
- `POST /api/orders/track` (implemented, requires login)

## Auth
- `GET/POST /api/auth/[...nextauth]` (GitHub OAuth)

## Uploads
- `POST /api/uploads/sign` (planned)

## Payments
- `POST /api/payments/stripe/create-session` (implemented)
- `POST /api/payments/stripe/webhook` (implemented)
- `POST /api/payments/razorpay/create-order` (disabled)
- `POST /api/payments/razorpay/verify` (disabled)

## Admin
- `GET /api/admin/dashboard/stats` (implemented)
- `GET /api/admin/products`
- `POST /api/admin/products`
- `GET /api/admin/products/[id]`
- `PATCH /api/admin/products/[id]`
- `DELETE /api/admin/products/[id]`
- `GET /api/admin/categories` (implemented)
- `POST /api/admin/categories` (implemented)
- `PATCH /api/admin/categories/[id]` (implemented)
- `DELETE /api/admin/categories/[id]` (implemented)
- `GET /api/admin/orders` (implemented)
- `GET /api/admin/orders/[id]` (implemented)
- `PATCH /api/admin/orders/[id]` (implemented)
- `PUT /api/admin/orders/[id]/status` (implemented)

## Auth note
Admin routes now enforce Auth.js session role (`ADMIN`).
Set `ADMIN_EMAILS` in `.env` as comma-separated email list for admin elevation.
