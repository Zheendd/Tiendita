import { useState } from 'react';
import { getProductDiscount } from '../utils/productPricing';
import { getProductVariants, getVariantStock } from '../utils/productVariants';

export default function ProductModal({
  product,
  usdToCup = 350,
  priceCurrency = 'USD',
  onToggleCurrency,
  onClose,
  onOrderSingle,
  onAddToCart,
}) {
  const [selectedVariant, setSelectedVariant] = useState('');

  if (!product) return null;

  const variants = getProductVariants(product);
  const selectedVariantStock = selectedVariant
    ? getVariantStock(product, selectedVariant)
    : null;
  const selectedProduct = {
    ...product,
    selected_variant: selectedVariant || null,
  };
  const usdPrice = Number(product.price || 0);
  const cupPrice = Math.round(usdPrice * Number(usdToCup || 0));
  const discount = getProductDiscount(product);
  const originalPrice =
    priceCurrency === 'USD'
      ? `$${discount?.originalPrice.toFixed(2)} USD`
      : `${Math.round(discount?.originalPrice * Number(usdToCup || 0)).toLocaleString('es-ES')} CUP`;

  const usdLabel = `$${usdPrice.toFixed(2)} USD`;
  const cupLabel = `${cupPrice.toLocaleString('es-ES')} CUP`;

  const primaryPrice = priceCurrency === 'USD' ? usdLabel : cupLabel;
  const secondaryPrice = priceCurrency === 'USD' ? cupLabel : usdLabel;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-zinc-950/80 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-rose-50 border border-rose-300 rounded-3xl overflow-hidden shadow-2xl product-modal"
      >
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-64 object-cover bg-rose-100"
          />
        ) : (
          <div className="w-full h-48 bg-rose-100 flex items-center justify-center text-sm text-zinc-500">
            Sin imagen
          </div>
        )}

        <div className="p-6 space-y-4 bg-rose-100/70">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-xl font-bold text-zinc-950">{product.name}</h3>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-rose-200 font-semibold text-xs cursor-pointer"
            >
              Cerrar
            </button>
          </div>

          {discount && (
            <div className="flex items-center gap-3">
              <span className="text-xl font-extrabold text-zinc-950">
                {primaryPrice}
              </span>
              <span className="text-sm text-zinc-500 line-through">
                {originalPrice}
              </span>
              <span className="sale-badge">-{discount.percentage}%</span>
            </div>
          )}

          <p className="text-sm text-zinc-800 leading-relaxed whitespace-pre-line">
            {product.description || 'Producto disponible en La Tiendita.'}
          </p>

          <div className="product-modal__availability">
            <span className="product-modal__stock">
              {selectedVariant
                ? selectedVariantStock === null
                  ? 'Stock de esta opción por confirmar'
                  : selectedVariantStock === 0
                    ? 'Esta opción está agotada'
                    : `${selectedVariantStock} unidades disponibles en ${selectedVariant}`
                : variants.length > 0
                  ? 'Selecciona una opción para ver su stock'
                  : product.stock_quantity === null || product.stock_quantity === undefined
                    ? 'Stock por confirmar'
                    : product.stock_quantity === 0
                      ? 'Agotado'
                      : `${product.stock_quantity} unidades disponibles`}
            </span>
          </div>

          {variants.length > 0 && (
            <label className="product-modal__variant">
              <span>Elige talla, número u opción</span>
              <select
                value={selectedVariant}
                onChange={(event) => setSelectedVariant(event.target.value)}
                required
              >
                <option value="">Selecciona una opción</option>
                {variants.map((variant) => {
                  const stock = getVariantStock(product, variant);
                  return (
                    <option key={variant} value={variant} disabled={stock === 0}>
                      {variant}{stock === 0 ? ' (agotado)' : ''}
                    </option>
                  );
                })}
              </select>
            </label>
          )}

          <button
            type="button"
            onClick={onToggleCurrency}
            className="w-full rounded-2xl bg-rose-50 hover:bg-rose-200/60 border border-rose-300 p-4 flex items-center justify-between transition cursor-pointer"
          >
            <div className="text-left">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                Precio en {priceCurrency} · Toca para cambiar
              </span>
              <span className="text-lg font-extrabold text-zinc-950">
                {primaryPrice}
              </span>
            </div>
            <span className="text-xs font-bold bg-zinc-950 text-rose-200 px-3 py-1.5 rounded-xl">
              {secondaryPrice}
            </span>
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => onOrderSingle(selectedProduct)}
              disabled={
                (variants.length > 0 && !selectedVariant) ||
                selectedVariantStock === 0
              }
              className="rounded-xl bg-zinc-950 hover:bg-zinc-800 text-rose-200 font-bold py-3 text-sm transition cursor-pointer"
            >
              Pedir este producto
            </button>
            <button
              type="button"
              onClick={() => onAddToCart(selectedProduct, true)}
              disabled={
                (variants.length > 0 && !selectedVariant) ||
                selectedVariantStock === 0
              }
              className="rounded-xl bg-rose-300 hover:bg-rose-400 text-zinc-950 font-bold py-3 text-sm border border-rose-400 transition cursor-pointer"
            >
              Agregar al carrito
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}