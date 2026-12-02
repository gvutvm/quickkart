import type { ProductCatalogueItem } from '../types/catalogue';
import { formatPaiseToInr } from '../utils/currency';

interface ProductCardProps {
  product: ProductCatalogueItem;
  cartQuantity: number;
  onAdd: (product: ProductCatalogueItem) => void;
  onUpdateQuantity: (productId: number, delta: number) => void;
}

export function ProductCard({
  product,
  cartQuantity,
  onAdd,
  onUpdateQuantity,
}: ProductCardProps) {
  const hasDiscount = product.mrpPaise > product.sellingPricePaise;
  const discountPercent = hasDiscount
    ? Math.round(((product.mrpPaise - product.sellingPricePaise) / product.mrpPaise) * 100)
    : 0;

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md">
      <div>
        <div className="relative mb-3 flex h-36 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {product.categoryName}
            </span>
          )}
          {hasDiscount && (
            <span className="absolute left-2 top-2 rounded-md bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white">
              {discountPercent}% OFF
            </span>
          )}
        </div>

        <p className="text-xs font-medium text-emerald-700">{product.categoryName}</p>
        <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold text-slate-900">
          {product.name}
        </h3>
        <p className="mt-1 text-xs text-slate-500">{product.unit}</p>
      </div>

      <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-3">
        <div>
          <span className="text-base font-bold text-slate-900">
            {formatPaiseToInr(product.sellingPricePaise)}
          </span>
          {hasDiscount && (
            <span className="ml-1.5 text-xs text-slate-400 line-through">
              {formatPaiseToInr(product.mrpPaise)}
            </span>
          )}
        </div>

        {!product.inStock ? (
          <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700">
            Out of stock
          </span>
        ) : cartQuantity > 0 ? (
          <div className="inline-flex items-center rounded-lg bg-emerald-600 text-white">
            <button
              type="button"
              aria-label={`Decrease ${product.name}`}
              onClick={() => onUpdateQuantity(product.id, -1)}
              className="px-2.5 py-1 text-sm font-bold hover:bg-emerald-700 rounded-l-lg"
            >
              -
            </button>
            <span className="px-2 text-xs font-bold">{cartQuantity}</span>
            <button
              type="button"
              aria-label={`Increase ${product.name}`}
              onClick={() => onUpdateQuantity(product.id, 1)}
              disabled={cartQuantity >= product.availableQuantity}
              className="px-2.5 py-1 text-sm font-bold hover:bg-emerald-700 rounded-r-lg disabled:opacity-50"
            >
              +
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onAdd(product)}
            className="rounded-lg border border-emerald-600 px-3 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-600 hover:text-white"
          >
            Add
          </button>
        )}
      </div>
    </article>
  );
}
