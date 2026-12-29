import type { CheckoutSummary } from '../checkout.server'

const price = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export default function OrderTotals({ subtotal, coupon, delivery, total }: Omit<CheckoutSummary, 'items'>) {
  return (
    <>
      <dl className="totals">
        <div>
          <dt>Subtotal</dt>
          <dd>{price.format(subtotal / 100)}</dd>
        </div>
        {coupon && !coupon.problem && (
          <div className="discount">
            <dt>Coupon {coupon.code}</dt>
            <dd>{price.format(-coupon.discountCents / 100)}</dd>
          </div>
        )}
        <div>
          <dt>{delivery.name} delivery</dt>
          <dd>{delivery.cents ? price.format(delivery.cents / 100) : 'Free'}</dd>
        </div>
      </dl>
      <p className="price">Total {price.format(total / 100)}</p>
    </>
  )
}
