import type { CartItem } from '../types/cart';
import { formatPaiseToInr } from '../utils/currency';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  subtotalPaise: number;
  onClose: () => void;
  onUpdateQuantity: (productId: number, delta: number) => void;
  onRemoveItem: (productId: number) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  subtotalPaise,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">Your Cart</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2.5 py-1 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            Close
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-base font-semibold text-slate-800">Your cart is empty</p>
              <p className="mt-1 text-sm text-slate-500">
                Add items from the store catalogue to get started.
              </p>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map(({ product, quantity }) => {
                const exceedsStock = quantity > product.availableQuantity;
                return (
                  <li
                    key={product.id}
                    className="flex gap-3 rounded-xl border border-slate-200 p-3"
                  >
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-[10px] font-semibold uppercase text-slate-400">
                          {product.categoryName.slice(0, 6)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">{product.name}</h3>
                          <p className="text-xs text-slate-500">
                            {product.unit} · {formatPaiseToInr(product.sellingPricePaise)} each
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(product.id)}
                          className="text-xs font-medium text-rose-600 hover:text-rose-700"
                        >
                          Remove
                        </button>
                      </div>

                      {exceedsStock && (
                        <p className="mt-1 text-xs font-medium text-amber-700">
                          Only {product.availableQuantity} available in store
                        </p>
                      )}

                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-lg border border-slate-300">
                          <button
                            type="button"
                            aria-label={`Decrease ${product.name}`}
                            onClick={() => onUpdateQuantity(product.id, -1)}
                            className="px-2.5 py-1 text-sm font-bold text-slate-700 hover:bg-slate-100"
                          >
                            -
                          </button>
                          <span className="px-2.5 text-sm font-semibold text-slate-900">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${product.name}`}
                            onClick={() => onUpdateQuantity(product.id, 1)}
                            className="px-2.5 py-1 text-sm font-bold text-slate-700 hover:bg-slate-100"
                          >
                            +
                          </button>
                        </div>
                        <span className="text-sm font-bold text-slate-900">
                          {formatPaiseToInr(product.sellingPricePaise * quantity)}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 p-5">
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="text-slate-600">Estimated Subtotal</span>
              <span className="text-base font-bold text-slate-900">
                {formatPaiseToInr(subtotalPaise)}
              </span>
            </div>
            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
