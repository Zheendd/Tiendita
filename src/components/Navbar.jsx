export default function Navbar({
  storeName = 'La Tiendita',
  logoUrl = '',
  usdToCup = 350,
  priceCurrency = 'USD',
  onToggleCurrency,
  activeTab = 'catalogo',
  onChangeTab,
  cartCount = 0,
  onOpenCart,
}) {
  return (
    <header className="store-header">
      <div className="store-header__inner">
        <div className="store-brand">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={storeName}
              className="store-brand__logo"
            />
          ) : (
            <div className="store-brand__monogram">
              <span>LT</span>
            </div>
          )}
          <div className="store-brand__copy">
            <h1>{storeName}</h1>
            <p>
              <span className="store-status-dot" />
              1 USD = {usdToCup} CUP
            </p>
          </div>
        </div>

        <div className="store-actions">
          <button
            type="button"
            onClick={onToggleCurrency}
            className="currency-toggle"
          >
            {priceCurrency} <span aria-hidden="true">⌄</span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="cart-button"
          >
            <span className="cart-button__icon" aria-hidden="true">＋</span>
            Mi carrito <span className="cart-count">{cartCount}</span>
          </button>
        </div>
      </div>

      <nav className="store-nav" aria-label="Navegación principal">
        <button
          type="button"
          onClick={() => onChangeTab('catalogo')}
          className={activeTab === 'catalogo' ? 'is-active' : ''}
        >
          Tienda
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('promociones')}
          className={activeTab === 'promociones' ? 'is-active' : ''}
        >
          Promociones
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('encargos')}
          className={activeTab === 'encargos' ? 'is-active' : ''}
        >
          Encargos
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('remesas')}
          className={activeTab === 'remesas' ? 'is-active' : ''}
        >
          Remesas
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('seguimiento')}
          className={activeTab === 'seguimiento' ? 'is-active' : ''}
        >
          Seguimiento
        </button>
      </nav>
    </header>
  );
}