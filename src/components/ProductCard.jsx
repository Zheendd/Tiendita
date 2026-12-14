import { getProductDiscount } from '../utils/productPricing';
import { getProductVariants, getVariantStock } from '../utils/productVariants';

export default function ProductCard({
  product,
  usdToCup = 350,
  priceCurrency = 'USD',
  onToggleCurrency,
  onSelectProduct,
  onAddToCart,
  isFavorite = false,
  onToggleFavorite,
}) {
  const usdPrice = Number(product.price || 0);
  const cupPrice = Math.round(usdPrice * Number(usdToCup || 0));
  const discount = getProductDiscount(product);
  const variants = getProductVariants(product);
  const originalCupPrice = discount
    ? Math.round(discount.originalPrice * Number(usdToCup || 0))
    : null;

  const usdLabel = `$${usdPrice.toFixed(2)} USD`;
  const cupLabel = `${cupPrice.toLocaleString('es-ES')} CUP`;
  const originalUsdLabel = discount ? `$${discount.originalPrice.toFixed(2)} USD` : '';
  const originalCupLabel = discount
    ? `${originalCupPrice.toLocaleString('es-ES')} CUP`
    : '';

  const primaryPrice = priceCurrency === 'USD' ? usdLabel : cupLabel;
  const secondaryPrice = priceCurrency === 'USD' ? cupLabel : usdLabel;
  const originalPrimaryPrice =
    priceCurrency === 'USD' ? originalUsdLabel : originalCupLabel;

  return (
    <article
      onClick={() => onSelectProduct(product)}
      className="product-card"
    >
      <div className="product-card__visual">
        <div className="product-card__image-wrap">
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              className="product-card__image"
            />
          ) : (
            <div className="product-card__placeholder">
              <span>LT</span>
            </div>
          )}
          {discount && (
            <span className="sale-badge">-{discount.percentage}%</span>
          )}
          <button
            type="button"
            className={`product-favorite-button ${isFavorite ? 'is-favorite' : ''}`}
            aria-label={
              isFavorite
                ? `Quitar ${product.name} de favoritos`
                : `Guardar ${product.name} en favoritos`
            }
            aria-pressed={isFavorite}
            onClick={(event) => {
              event.stopPropagation();
              onToggleFavorite?.(product.id);
            }}
          >
            <span aria-hidden="true">{isFavorite ? '♥' : '♡'}</span>
          </button>
        </div>

        <div className="product-card__details">
          <span className="product-card__eyebrow">
            {product.category?.trim() || 'Otros'}
          </span>
          <h3>{product.name}</h3>
          {product.description && <p>{product.description}</p>}
          <div className="product-card__availability">
            <span>
              {variants.length > 0
                ? 'Stock según opción seleccionada'
                : product.stock_quantity === null || product.stock_quantity === undefined
                  ? 'Stock por confirmar'
                  : product.stock_quantity === 0
                    ? 'Agotado'
                    : `${product.stock_quantity} en stock`}
            </span>
            {variants.length > 0 && (
              <span className="product-card__variants">
                {variants.map((variant) => {
                  const stock = getVariantStock(product, variant);
                  return `${variant}${stock === 0 ? ' (agotado)' : stock !== null ? ` (${stock})` : ''}`;
                }).join(' · ')}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="product-card__footer">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleCurrency();
          }}
          title="Toca para alternar entre USD y CUP"
          className="product-price"
        >
          <div className="product-price__copy">
            <span className="product-price__label">Precio en {priceCurrency}</span>
            <span className={discount ? 'product-price__amount is-sale' : 'product-price__amount'}>
              {primaryPrice}
            </span>
            {discount && (
              <span className="product-price__original">{originalPrimaryPrice}</span>
            )}
          </div>
          <span className="product-price__alternate">
            {secondaryPrice}
          </span>
        </button>

        <div className="product-card__actions">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectProduct(product);
            }}
            className="product-details-button"
          >
            Especificaciones
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (variants.length > 0) {
                onSelectProduct(product);
              } else {
                onAddToCart(product, false);
              }
            }}
            className="product-add-button"
          >
            {variants.length > 0 ? 'Elegir opción' : '+ Agregar'}
          </button>
        </div>
      </div>
    </article>
  );
}