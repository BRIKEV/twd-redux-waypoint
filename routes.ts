import { defineRoutes, index, layout, route } from '@reduxjs/waypoint'

// Development only. Tests pass through this page to start each visit from scratch.
const testRoutes = process.env.NODE_ENV === 'development' ? [route('__test/blank', './twd-tests/blank.tsx')] : []

export const routes = defineRoutes([
  layout('./routes/layout.tsx', [
    index('./routes/home.tsx'), // /
    route('products', './routes/products.tsx'), // /products
    route('products/:productId', './routes/product.tsx'),
    route('cart', './routes/cart.tsx'),
    route('sign-in', './routes/sign-in.tsx'),
    layout('./routes/customer.tsx', [
      route('account', './routes/account.tsx'),
      route('checkout', './routes/checkout.tsx'),
      route('review', './routes/review.tsx'),
      route('orders/:orderId', './routes/order.tsx'),
    ]),
    ...testRoutes,
  ]),
])
