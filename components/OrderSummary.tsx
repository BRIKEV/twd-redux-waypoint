import type { CheckoutSummary } from '../checkout.server'

import OrderTotals from './OrderTotals'

const price = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export default function OrderSummary({ items, ...totals }: CheckoutSummary) {
  return (
    <section>
      <h2>Order summary</h2>
      {items.map(({ product, quantity, lineCents }) => (
        <div className="line" key={product.id}>
          <img src={product.image} width="72" height="60" alt="" />
          <span>
            {quantity} × {product.name}
          </span>
          <strong>{price.format(lineCents / 100)}</strong>
        </div>
      ))}
      <OrderTotals {...totals} />
    </section>
  )
}
