import { action, Form, type LoaderArgs, redirect, response, type RouteProps, useAction } from '@reduxjs/waypoint'
import { useFormStatus } from 'react-dom'

import { changeQuantity } from '../cart.server'
import { applyCoupon, chooseDelivery, listDeliveryOptions, readCheckout } from '../checkout.server'
import OrderTotals from '../components/OrderTotals'
import { shopper } from '../session.server'
import { type Shipping, shippingFields, validateShipping } from '../shipping'

type Module = typeof import('./checkout')
type CheckoutProps = RouteProps<Module>

export async function loader({ context }: LoaderArgs) {
  const session = context.get(shopper)
  if (!session.cart.size) return redirect('/cart')
  return {
    shipping: session.shipping ?? null,
    options: listDeliveryOptions(),
    summary: await readCheckout(session),
  }
}

export const actions = {
  save: action({
    preserve: shippingFields.map(([key]) => key),
    handler(input: Shipping & { delivery?: string }, { context }) {
      const session = context.get(shopper)
      if (!session.cart.size) return redirect('/cart')

      const { shipping, issues } = validateShipping(input)
      // The radio buttons already saved the choice, unless the page was used without JavaScript.
      if (input?.delivery !== undefined && !chooseDelivery(session, input.delivery)) {
        issues.push({ path: ['delivery'], message: 'Choose one of the delivery options.' })
      }
      if (issues.length) return response({ issues }, { status: 'unprocessable_content' })

      session.shipping = shipping
      return redirect('/review')
    },
  }),

  quantity: action({
    async handler(input: { id: string; quantity: number }, { context }) {
      const { cart } = context.get(shopper)
      const problem = await changeQuantity(cart, input)
      if (problem) return response({ issues: [{ message: problem }] }, { status: 'unprocessable_content' })
      if (!cart.size) return redirect('/cart')
    },
  }),

  delivery: action({
    handler(id: string, { context }) {
      if (!chooseDelivery(context.get(shopper), id)) {
        return response({ issues: [{ message: 'Unknown delivery option.' }] }, { status: 'unprocessable_content' })
      }
    },
  }),

  coupon: action({
    preserve: ['code'],
    async handler(input: { code: string }, { context }) {
      const problem = await applyCoupon(context.get(shopper), input?.code)
      if (problem) {
        return response({ issues: [{ path: ['code'], message: problem }] }, { status: 'unprocessable_content' })
      }
    },
  }),

  removeCoupon: action({
    handler(_input: undefined, { context }) {
      delete context.get(shopper).coupon
    },
  }),
}

const price = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

function SubmitButton({ children, waiting }: { children: string; waiting: string }) {
  const { pending } = useFormStatus()
  return <button disabled={pending}>{pending ? waiting : children}</button>
}

function DeliveryOptions({ data, actions }: Pick<CheckoutProps, 'data' | 'actions'>) {
  const { submit, pending, result } = useAction(actions.delivery)
  return (
    <fieldset className="delivery" disabled={pending}>
      <legend>Delivery</legend>
      {data.options.map((option) => (
        <label key={option.id}>
          <input
            type="radio"
            name="delivery"
            value={option.id}
            defaultChecked={option.id === data.summary.delivery.id}
            onChange={() => submit(option.id)}
          />
          <strong>{option.name}</strong>
          <span>{option.time}</span>
          <span>{option.cents ? price.format(option.cents / 100) : 'Free'}</span>
        </label>
      ))}
      {result && result.status !== 'success' && result.status !== 'redirect' && (
        <p role="alert">Could not update the delivery. Choose it again.</p>
      )}
    </fieldset>
  )
}

type RowProps = {
  item: CheckoutProps['data']['summary']['items'][number]
  update: CheckoutProps['actions']['quantity']
}

function ProductRow({ item: { product, quantity, lineCents }, update }: RowProps) {
  const { submit, pending, result } = useAction(update)
  const setQuantity = (quantity: number) => submit({ id: product.id, quantity })

  return (
    <tr aria-busy={pending}>
      <th scope="row">
        {product.name}
        {result?.status === 'invalid' && <span role="alert">{result.issues[0]?.message}</span>}
        {(result?.status === 'failed' || result?.status === 'unanswered') && (
          <span role="alert">Could not update this item. Refresh the page to check it.</span>
        )}
      </th>
      <td>
        <div className="stepper">
          <button
            aria-label={'Decrease ' + product.name}
            disabled={pending || quantity === 1}
            onClick={() => setQuantity(quantity - 1)}
          >
            −
          </button>
          <span>{quantity}</span>
          <button aria-label={'Increase ' + product.name} disabled={pending} onClick={() => setQuantity(quantity + 1)}>
            +
          </button>
          <button aria-label={'Remove ' + product.name} disabled={pending} onClick={() => setQuantity(0)}>
            ×
          </button>
        </div>
      </td>
      <td>{price.format(lineCents / 100)}</td>
    </tr>
  )
}

function Coupon({ data, actions }: Pick<CheckoutProps, 'data' | 'actions'>) {
  const { submit, pending, result } = useAction(actions.removeCoupon)
  const { coupon } = data.summary

  if (coupon) {
    return (
      <div className="coupon">
        <p role="status">{coupon.problem ?? `Coupon ${coupon.code} applied.`}</p>
        <button disabled={pending} onClick={() => submit()}>
          Remove coupon
        </button>
        {(result?.status === 'failed' || result?.status === 'unanswered') && (
          <p role="alert">Could not remove the coupon. Try again.</p>
        )}
      </div>
    )
  }

  return (
    <Form action={actions.coupon} className="coupon" autoComplete="off">
      {(answer) => {
        const field = answer?.field('code')
        const failed = answer?.status === 'failed' || answer?.status === 'unanswered'
        const error = field?.error ?? (failed ? 'Could not check the coupon. Try again.' : undefined)
        return (
          <>
            <label htmlFor="code">Coupon code</label>
            <input
              id="code"
              name="code"
              defaultValue={field?.value ?? ''}
              aria-invalid={!!error}
              aria-describedby={error ? 'code-error' : undefined}
            />
            <SubmitButton waiting="Checking…">Apply</SubmitButton>
            {error && (
              <p id="code-error" role="alert">
                {error}
              </p>
            )}
          </>
        )
      }}
    </Form>
  )
}

export default function Checkout({ data, actions }: CheckoutProps) {
  const { items, ...totals } = data.summary
  return (
    <main className="page">
      <title>Checkout | Waypoint Outfitters</title>
      <h1>Checkout</h1>
      <p>Demo checkout. Use fictional details only.</p>

      <div className="checkout">
        <Form action={actions.save} noValidate autoComplete="off">
          {(result) => (
            <>
              <h2>Shipping details</h2>
              {result?.status === 'invalid' && <p role="alert">Check the highlighted fields.</p>}
              <div className="shipping">
                {shippingFields.map(([key, label]) => {
                  const field = result?.field(key)

                  return (
                    <div key={key}>
                      <label htmlFor={key}>{label}</label>
                      <input
                        id={key}
                        name={key}
                        type={key === 'email' ? 'email' : 'text'}
                        required
                        defaultValue={field?.value ?? data.shipping?.[key] ?? ''}
                        aria-invalid={!!field?.error}
                        aria-describedby={field?.error ? key + '-error' : undefined}
                      />
                      {field?.error && <span id={key + '-error'}>{field.error}</span>}
                    </div>
                  )
                })}
              </div>
              <DeliveryOptions data={data} actions={actions} />
              <SubmitButton waiting="Saving…">Review order</SubmitButton>
              {(result?.status === 'failed' || result?.status === 'unanswered') && (
                <p role="alert">Check your connection and try saving again.</p>
              )}
            </>
          )}
        </Form>

        <section className="basket" aria-labelledby="basket">
          <h2 id="basket">Your order</h2>
          <table>
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Quantity</th>
                <th scope="col">Price</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <ProductRow key={item.product.id} item={item} update={actions.quantity} />
              ))}
            </tbody>
          </table>
          <Coupon data={data} actions={actions} />
          <OrderTotals {...totals} />
        </section>
      </div>
    </main>
  )
}
