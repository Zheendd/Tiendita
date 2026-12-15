import { useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { storeConfig } from './config/storeConfig';
import Admin from './pages/Admin';
import Navbar from './components/Navbar';
import ProductCard from './components/ProductCard';
import ProductCarousel from './components/ProductCarousel';
import ProductModal from './components/ProductModal';
import CartDrawer from './components/CartDrawer';
import { getProductDiscount } from './utils/productPricing';
import { getVariantStock } from './utils/productVariants';
import { customOrderTrackingStages, getTrackingStageLabel } from './utils/orderTracking';

function Storefront({ initialTab = 'catalogo' }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [trackingCode, setTrackingCode] = useState(
    () => new URLSearchParams(window.location.search).get('codigo') || ''
  );
  const [trackingResult, setTrackingResult] = useState(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState('');
  const [products, setProducts] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('todos');
  const [sortOrder, setSortOrder] = useState('newest');
  const [minimumPrice, setMinimumPrice] = useState('');
  const [maximumPrice, setMaximumPrice] = useState('');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [favoriteProductIds, setFavoriteProductIds] = useState(() => {
    try {
      const savedFavorites = JSON.parse(
        window.localStorage.getItem('la-tiendita-favorites') || '[]'
      );
      return Array.isArray(savedFavorites) ? savedFavorites.map(String) : [];
    } catch {
      return [];
    }
  });
  const [usdToCup, setUsdToCup] = useState(350);
  const [remittanceRates, setRemittanceRates] = useState([]);
  const [loading, setLoading] = useState(true);

  const [priceCurrency, setPriceCurrency] = useState('USD');
  const [selectedProduct, setSelectedProduct] = useState(null);

  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');

  const [orderStore, setOrderStore] = useState('Shein');
  const [productLink, setProductLink] = useState('');
  const [orderDetails, setOrderDetails] = useState('');
  const [orderClientName, setOrderClientName] = useState('');

  const [selectedCurrency, setSelectedCurrency] = useState('USD');
  const [sendAmount, setSendAmount] = useState('100');
  const [remitSenderName, setRemitSenderName] = useState('');
  const [remitReceiverInfo, setRemitReceiverInfo] = useState('');

  useEffect(() => {
    fetchStoreData();
  }, []);

  useEffect(() => {
    const sharedCode = new URLSearchParams(window.location.search).get('codigo');
    if (initialTab === 'seguimiento' && sharedCode) {
      lookupTracking(sharedCode);
    }
  }, [initialTab]);

  useEffect(() => {
    window.localStorage.setItem(
      'la-tiendita-favorites',
      JSON.stringify(favoriteProductIds)
    );
  }, [favoriteProductIds]);

  async function fetchStoreData() {
    setLoading(true);
    const [settingsRes, ratesRes, productsRes] = await Promise.all([
      supabase.from('store_settings').select('usd_to_cup').eq('id', 'main').single(),
      supabase.from('remittance_rates').select('*').eq('active', true).order('code'),
      supabase.from('products').select('*').order('id', { ascending: false }),
    ]);

    if (settingsRes.data?.usd_to_cup) {
      setUsdToCup(Number(settingsRes.data.usd_to_cup));
    }
    if (ratesRes.data && ratesRes.data.length > 0) {
      setRemittanceRates(ratesRes.data);
      setSelectedCurrency(ratesRes.data[0].code);
    }
    if (productsRes.data) {
      setProducts(productsRes.data);
    }
    setLoading(false);
  }

  function toggleCurrency() {
    setPriceCurrency((prev) => (prev === 'USD' ? 'CUP' : 'USD'));
  }

  function changeTab(tab) {
    setActiveTab(tab);
    if (tab === 'seguimiento') {
      navigate('/seguimiento');
    } else if (window.location.pathname === '/seguimiento') {
      navigate('/');
    }
  }

  async function lookupTracking(code) {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      setTrackingResult(null);
      setTrackingError('Escribe el código de seguimiento que te compartió la tienda.');
      return;
    }

    setTrackingLoading(true);
    setTrackingError('');
    setTrackingResult(null);
    try {
      const { data, error } = await supabase.rpc(
        'lookup_custom_order_tracking',
        { p_tracking_code: cleanCode }
      );
      if (error) throw error;
      if (!data) {
        setTrackingError('No encontramos un encargo con ese código. Revísalo e inténtalo otra vez.');
        return;
      }
      setTrackingResult(data);
    } catch (error) {
      console.error('Error al consultar el seguimiento:', error);
      setTrackingError(
        'No pudimos consultar el seguimiento. Inténtalo más tarde o contacta directamente con la tienda.'
      );
    } finally {
      setTrackingLoading(false);
    }
  }

  function handleTrackingSubmit(event) {
    event.preventDefault();
    const cleanCode = trackingCode.trim().toUpperCase();
    if (!cleanCode) {
      setTrackingError('Escribe el código de seguimiento que te compartió la tienda.');
      return;
    }
    setTrackingCode(cleanCode);
    navigate(`/seguimiento?codigo=${encodeURIComponent(cleanCode)}`);
    lookupTracking(cleanCode);
  }

  function toggleFavorite(productId) {
    const normalizedId = String(productId);
    setFavoriteProductIds((current) =>
      current.includes(normalizedId)
        ? current.filter((id) => id !== normalizedId)
        : [...current, normalizedId]
    );
  }

  function addToCart(product, openDrawerAfter = false) {
    setCart((prev) => {
      const stock = getVariantStock(product, product.selected_variant);
      if (stock === 0) return prev;

      const existing = prev.find(
        (item) =>
          item.id === product.id &&
          item.selected_variant === product.selected_variant
      );
      if (existing) {
        if (stock !== null && existing.qty >= stock) return prev;
        return prev.map((item) =>
          item.id === product.id &&
          item.selected_variant === product.selected_variant
            ? { ...item, qty: item.qty + 1 }
            : item
        );
      }
      return [...prev, { ...product, qty: 1 }];
    });
    if (openDrawerAfter) {
      setSelectedProduct(null);
      setCartOpen(true);
    }
  }

  function updateQty(itemToUpdate, delta) {
    setCart((prev) =>
      prev
        .map((item) => {
          const matches =
            item.id === itemToUpdate.id &&
            item.selected_variant === itemToUpdate.selected_variant;
          if (!matches) return item;

          if (delta > 0) {
            const stock = getVariantStock(item, item.selected_variant);
            if (stock !== null && item.qty >= stock) return item;
          }
          return { ...item, qty: item.qty + delta };
        })
        .filter((item) => item.qty > 0)
    );
  }

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.qty, 0),
    [cart]
  );

  const productCategories = useMemo(() => {
    const categories = new Map();
    products.forEach((product) => {
      const category = product.category?.trim() || 'Otros';
      categories.set(category.toLocaleLowerCase(), category);
    });
    return [...categories.values()].sort((a, b) => a.localeCompare(b, 'es'));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const normalizedQuery = searchQuery
      .trim()
      .toLocaleLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const minimum = minimumPrice.trim() === '' ? null : Number(minimumPrice);
    const maximum = maximumPrice.trim() === '' ? null : Number(maximumPrice);
    const matchingProducts = products.filter((product) => {
      const category = product.category?.trim() || 'Otros';
      const price = Number(product.price || 0);
      const matchesCategory =
        selectedCategory === 'todos' ||
        category.toLocaleLowerCase() === selectedCategory.toLocaleLowerCase();
      const matchesPrice =
        (minimum === null || price >= minimum) &&
        (maximum === null || price <= maximum);
      const matchesFavorite =
        !showFavoritesOnly || favoriteProductIds.includes(String(product.id));
      const searchableText = [
        product.name,
        product.description,
        category,
      ]
        .join(' ')
        .toLocaleLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

      return (
        matchesCategory &&
        matchesPrice &&
        matchesFavorite &&
        searchableText.includes(normalizedQuery)
      );
    });

    return matchingProducts.sort((a, b) => {
      if (sortOrder === 'price-ascending') {
        return Number(a.price || 0) - Number(b.price || 0);
      }
      if (sortOrder === 'price-descending') {
        return Number(b.price || 0) - Number(a.price || 0);
      }
      const createdAtA = Date.parse(a.created_at || '');
      const createdAtB = Date.parse(b.created_at || '');
      if (Number.isFinite(createdAtA) && Number.isFinite(createdAtB)) {
        return createdAtB - createdAtA;
      }
      const idA = Number(a.id);
      const idB = Number(b.id);
      if (Number.isFinite(idA) && Number.isFinite(idB)) {
        return idB - idA;
      }
      return String(b.id || '').localeCompare(String(a.id || ''));
    });
  }, [
    products,
    searchQuery,
    selectedCategory,
    minimumPrice,
    maximumPrice,
    showFavoritesOnly,
    favoriteProductIds,
    sortOrder,
  ]);

  const { carouselSections, regularProducts } = useMemo(() => {
    const groups = new Map();
    const regular = [];

    filteredProducts.forEach((product) => {
      const carouselName = product.carousel_name?.trim();
      if (!carouselName) {
        regular.push(product);
        return;
      }

      const groupKey = carouselName.toLocaleLowerCase();
      const existingGroup = groups.get(groupKey);
      if (existingGroup) {
        existingGroup.products.push(product);
      } else {
        groups.set(groupKey, { title: carouselName, products: [product] });
      }
    });

    return {
      carouselSections: [...groups.values()],
      regularProducts: regular,
    };
  }, [filteredProducts]);

  const promotedProducts = useMemo(
    () => products.filter((product) => getProductDiscount(product)),
    [products]
  );

  const favoriteCount = useMemo(
    () =>
      products.filter((product) =>
        favoriteProductIds.includes(String(product.id))
      ).length,
    [products, favoriteProductIds]
  );

  const hasCatalogFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'todos' ||
    minimumPrice !== '' ||
    maximumPrice !== '' ||
    showFavoritesOnly ||
    sortOrder !== 'newest';

  function clearCatalogFilters() {
    setSearchQuery('');
    setSelectedCategory('todos');
    setMinimumPrice('');
    setMaximumPrice('');
    setShowFavoritesOnly(false);
    setSortOrder('newest');
  }

  function getWhatsAppUrl(message) {
    const phone = storeConfig.whatsappNumber;
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }

  function getOrderRegistrationError(error) {
    const errorMessage =
      typeof error?.message === 'string' ? error.message : String(error);
    const errorCode = typeof error?.code === 'string' ? error.code : '';
    const normalizedMessage = errorMessage.toLowerCase();
    let guidance =
      'Comprueba la conexión e intenta de nuevo. El pedido no se envió a WhatsApp.';

    if (
      errorCode === '42501' ||
      normalizedMessage.includes('row-level security') ||
      normalizedMessage.includes('permission denied')
    ) {
      guidance =
        'Supabase rechazó el pedido por permisos. Ejecuta la migración 20261214030000_fix_order_permissions.sql en el editor SQL de Supabase.';
    } else if (
      errorCode === '42P01' ||
      errorCode === 'PGRST205' ||
      (normalizedMessage.includes('relation') &&
        normalizedMessage.includes('does not exist'))
    ) {
      guidance =
        'No se encuentra la tabla de pedidos. Ejecuta la migración 20261214020000_create_order_management.sql en el editor SQL de Supabase.';
    } else if (
      errorCode === '42703' ||
      errorCode === 'PGRST204'
    ) {
      guidance =
        'La tabla de pedidos tiene un esquema incompleto o desactualizado. Ejecuta las migraciones de gestión de pedidos en Supabase y vuelve a intentarlo.';
    }

    return `${guidance}\n\nDetalle de Supabase: ${errorMessage}${
      errorCode ? ` (código ${errorCode})` : ''
    }`;
  }

  async function submitOrder(order, message) {
    const whatsappWindow = window.open('about:blank', '_blank');

    try {
      const { error } = await supabase.from('orders').insert({
        order_type: order.order_type,
        customer_name: order.customer_name?.trim() || 'Cliente de WhatsApp',
        details: order.details,
        total: order.total,
        currency: order.currency || 'USD',
        status: 'pending',
      });

      if (error) throw error;

      const url = getWhatsAppUrl(message);
      if (whatsappWindow) {
        whatsappWindow.opener = null;
        whatsappWindow.location.href = url;
      } else {
        window.location.assign(url);
      }
    } catch (error) {
      whatsappWindow?.close();
      console.error('Error al registrar el pedido:', error);
      window.alert(`No pudimos registrar tu pedido.\n\n${getOrderRegistrationError(error)}`);
    }
  }

  function handleOrderSingleProduct(product) {
    const usd = Number(product.price || 0);
    const cup = Math.round(usd * Number(usdToCup || 0));
    const msg = [
      `Hola *La Tiendita*, quiero pedir este producto:`,
      ``,
      `• *Producto:* ${product.name}`,
      product.selected_variant ? `• *Opción:* ${product.selected_variant}` : '',
      `• *Precio:* $${usd.toFixed(2)} USD / ${cup.toLocaleString('es-ES')} CUP`,
    ].filter(Boolean).join('\n');
    return submitOrder(
      {
        order_type: 'product',
        total: usd,
        currency: 'USD',
        details: {
          items: [{
            id: product.id,
            name: product.name,
            variant: product.selected_variant || null,
            quantity: 1,
            unit_price: usd,
          }],
          total_cup: cup,
        },
      },
      msg
    );
  }

  function handleSendCatalogOrder(e) {
    e.preventDefault();
    if (cart.length === 0) return;

    const lines = cart.map((item) => {
      const lineUsd = Number(item.price || 0) * item.qty;
      const lineCup = Math.round(lineUsd * Number(usdToCup || 0));
      const variant = item.selected_variant ? ` (${item.selected_variant})` : '';
      return `• ${item.qty}x ${item.name}${variant} — $${lineUsd.toFixed(2)} USD / ${lineCup.toLocaleString('es-ES')} CUP`;
    });

    const totalUsd = cart.reduce((acc, item) => acc + Number(item.price || 0) * item.qty, 0);
    const totalCup = Math.round(totalUsd * Number(usdToCup || 0));

    const msg = [
      `Hola *La Tiendita*, quiero hacer el siguiente pedido:`,
      ``,
      ...lines,
      ``,
      `*Total:* $${totalUsd.toFixed(2)} USD | *${totalCup.toLocaleString('es-ES')} CUP*`,
      customerName ? `*Cliente:* ${customerName}` : '',
      deliveryAddress ? `*Entrega:* ${deliveryAddress}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    return submitOrder(
      {
        order_type: 'cart',
        customer_name: customerName.trim(),
        total: totalUsd,
        currency: 'USD',
        details: {
          items: cart.map((item) => ({
            id: item.id,
            name: item.name,
            quantity: item.qty,
            unit_price: Number(item.price || 0),
            variant: item.selected_variant || null,
          })),
          total_cup: totalCup,
          delivery_address: deliveryAddress.trim(),
        },
      },
      msg
    );
  }

  function handleSendCustomOrder(e) {
    e.preventDefault();
    if (!productLink.trim()) return;

    const msg = [
      `Hola *La Tiendita*, quiero cotizar un encargo internacional:`,
      ``,
      `*Tienda:* ${orderStore}`,
      `*Enlace:* ${productLink.trim()}`,
      orderDetails.trim() ? `*Detalles (talla/color/cantidad):* ${orderDetails.trim()}` : '',
      orderClientName.trim() ? `*Cliente:* ${orderClientName.trim()}` : '',
      ``,
      `_Entiendo que el encargo se confirma pagando una parte por adelantado y el resto contra entrega._`,
    ]
      .filter(Boolean)
      .join('\n');

    return submitOrder(
      {
        order_type: 'custom',
        customer_name: orderClientName.trim(),
        total: 0,
        currency: 'USD',
        details: {
          store: orderStore,
          product_url: productLink.trim(),
          specifications: orderDetails.trim(),
        },
      },
      msg
    );
  }

  const activeRateObj = useMemo(
    () => remittanceRates.find((r) => r.code === selectedCurrency) || null,
    [remittanceRates, selectedCurrency]
  );

  const cupToReceive = useMemo(() => {
    const amount = Number(sendAmount || 0);
    const rate = Number(activeRateObj?.cup_per_unit || 0);
    if (amount <= 0 || rate <= 0) return 0;
    return Math.round(amount * rate);
  }, [sendAmount, activeRateObj]);

  function handleSendRemittance(e) {
    e.preventDefault();
    const amount = Number(sendAmount || 0);
    if (!activeRateObj || amount <= 0) return;

    const msg = [
      `Hola *La Tiendita*, quiero coordinar una *remesa*:`,
      ``,
      `*Envían desde exterior:* ${amount} ${activeRateObj.code} (${activeRateObj.label})`,
      `*Tasa del día:* 1 ${activeRateObj.code} = ${activeRateObj.cup_per_unit} CUP`,
      `*Reciben en Cuba:* ${cupToReceive.toLocaleString('es-ES')} CUP`,
      remitSenderName.trim() ? `*Quien envía:* ${remitSenderName.trim()}` : '',
      remitReceiverInfo.trim() ? `*Datos de entrega en Cuba:* ${remitReceiverInfo.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    return submitOrder(
      {
        order_type: 'remittance',
        customer_name: remitSenderName.trim(),
        total: amount,
        currency: activeRateObj.code,
        details: {
          currency_label: activeRateObj.label,
          rate_cup_per_unit: Number(activeRateObj.cup_per_unit),
          total_cup: cupToReceive,
          recipient: remitReceiverInfo.trim(),
        },
      },
      msg
    );
  }

  return (
    <div className="store-shell">
      <Navbar
        storeName="La Tiendita"
        logoUrl={storeConfig.logoUrl || ''}
        usdToCup={usdToCup}
        priceCurrency={priceCurrency}
        onToggleCurrency={toggleCurrency}
        activeTab={activeTab}
        onChangeTab={changeTab}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="store-main">
        {activeTab === 'catalogo' && (
          <section className="space-y-6">
            <div className="store-hero">
              <div className="store-hero__copy">
                <span className="store-kicker">Curado para ti · La Tiendita</span>
                <h2>
                  Pequeños detalles,
                  <br />
                  <em>grandes favoritos.</em>
                </h2>
                <p>
                  Encuentra eso que estabas buscando. Una selección especial,
                  precios claros y pedidos fáciles por WhatsApp.
                </p>
                <button
                  type="button"
                  onClick={() => document.getElementById('catalogo-productos')?.scrollIntoView({ behavior: 'smooth' })}
                  className="hero-cta"
                >
                  Explorar productos <span aria-hidden="true">↓</span>
                </button>
              </div>
              <div className="store-hero__art" aria-hidden="true">
                <div className="hero-orbit hero-orbit--one" />
                <div className="hero-orbit hero-orbit--two" />
                <span className="hero-monogram">LT</span>
                <span className="hero-caption">ESTILO · CUIDADO · DETALLE</span>
                <span className="hero-sparkle">✳</span>
              </div>
              <div className="store-hero__note">
                <span>01</span>
                <span>Tu próxima compra favorita empieza aquí</span>
                <button type="button" onClick={toggleCurrency} title="Cambiar moneda">
                  Precios en {priceCurrency} <span aria-hidden="true">↗</span>
                </button>
              </div>
            </div>

            <div className="catalog-heading" id="catalogo-productos">
              <div>
                <span className="store-kicker">Nuestra selección</span>
                <h2>Productos disponibles</h2>
              </div>
              <span>
                {filteredProducts.length} de {products.length} productos
              </span>
            </div>

            {loading ? (
              <div className="catalog-empty">
                Cargando catálogo...
              </div>
            ) : products.length === 0 ? (
              <div className="catalog-empty">
                Aún no hay productos publicados.
              </div>
            ) : (
              <>
                <div className="catalog-tools">
                  <label className="catalog-search">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                    >
                      <circle cx="10.8" cy="10.8" r="6.8" />
                      <path d="m16 16 4.2 4.2" />
                    </svg>
                    <span className="sr-only">Buscar productos</span>
                    <input
                      type="search"
                      placeholder="¿Qué estás buscando?"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Limpiar búsqueda"
                      >
                        ×
                      </button>
                    )}
                  </label>

                  <div className="category-filter" aria-label="Filtrar por categoría">
                    <button
                      type="button"
                      className={selectedCategory === 'todos' ? 'is-selected' : ''}
                      aria-pressed={selectedCategory === 'todos'}
                      onClick={() => setSelectedCategory('todos')}
                    >
                      Todos
                    </button>
                    {productCategories.map((category) => (
                      <button
                        type="button"
                        key={category}
                        className={
                          selectedCategory.toLocaleLowerCase() === category.toLocaleLowerCase()
                            ? 'is-selected'
                            : ''
                        }
                        aria-pressed={
                          selectedCategory.toLocaleLowerCase() === category.toLocaleLowerCase()
                        }
                        onClick={() => setSelectedCategory(category)}
                      >
                        {category}
                      </button>
                    ))}
                  </div>

                  <div className="catalog-refinements">
                    <label className="catalog-sort">
                      <span>Ordenar</span>
                      <select
                        value={sortOrder}
                        onChange={(event) => setSortOrder(event.target.value)}
                        aria-label="Ordenar productos"
                      >
                        <option value="newest">Más recientes</option>
                        <option value="price-ascending">Precio: menor a mayor</option>
                        <option value="price-descending">Precio: mayor a menor</option>
                      </select>
                    </label>

                    <fieldset className="catalog-price-filter">
                      <legend>Precio en USD</legend>
                      <label>
                        <span className="sr-only">Precio mínimo en USD</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Mín."
                          value={minimumPrice}
                          onChange={(event) => setMinimumPrice(event.target.value)}
                        />
                      </label>
                      <span aria-hidden="true">–</span>
                      <label>
                        <span className="sr-only">Precio máximo en USD</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Máx."
                          value={maximumPrice}
                          onChange={(event) => setMaximumPrice(event.target.value)}
                        />
                      </label>
                    </fieldset>

                    <button
                      type="button"
                      className={`catalog-favorites-toggle ${showFavoritesOnly ? 'is-selected' : ''}`}
                      aria-pressed={showFavoritesOnly}
                      onClick={() => setShowFavoritesOnly((value) => !value)}
                    >
                      <span aria-hidden="true">{showFavoritesOnly ? '♥' : '♡'}</span>
                      Favoritos ({favoriteCount})
                    </button>
                    {hasCatalogFilters && (
                      <button
                        type="button"
                        className="catalog-clear-filters"
                        onClick={clearCatalogFilters}
                      >
                        Limpiar filtros
                      </button>
                    )}
                  </div>
                </div>

                {filteredProducts.length === 0 ? (
                  <div className="catalog-empty catalog-empty--filtered">
                    <strong>No encontramos productos</strong>
                    <span>Prueba otra búsqueda o selecciona una categoría diferente.</span>
                    <button
                      type="button"
                      onClick={clearCatalogFilters}
                    >
                      Ver todos los productos
                    </button>
                  </div>
                ) : (
                  <div className="product-sections">
                    {carouselSections.map((section) => (
                      <ProductCarousel
                        key={section.title}
                        title={section.title}
                        products={section.products}
                        renderProduct={(product) => (
                          <ProductCard
                            key={product.id}
                            product={product}
                            usdToCup={usdToCup}
                            priceCurrency={priceCurrency}
                            onToggleCurrency={toggleCurrency}
                            onSelectProduct={setSelectedProduct}
                            onAddToCart={addToCart}
                            isFavorite={favoriteProductIds.includes(String(product.id))}
                            onToggleFavorite={toggleFavorite}
                          />
                        )}
                      />
                    ))}
                    {regularProducts.length > 0 && (
                      <div className="product-grid" aria-label="Todos los demás productos">
                        {regularProducts.map((product) => (
                          <ProductCard
                            key={product.id}
                            product={product}
                            usdToCup={usdToCup}
                            priceCurrency={priceCurrency}
                            onToggleCurrency={toggleCurrency}
                            onSelectProduct={setSelectedProduct}
                            onAddToCart={addToCart}
                            isFavorite={favoriteProductIds.includes(String(product.id))}
                            onToggleFavorite={toggleFavorite}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {activeTab === 'promociones' && (
          <section className="promotions-page">
            <div className="promotions-banner">
              <span className="store-kicker">Oportunidades por tiempo limitado</span>
              <h2>Un capricho, <em>mejor precio.</em></h2>
              <p>
                Descubre los productos en promoción y aprovecha antes de que
                vuelvan a su precio habitual.
              </p>
              <span className="promotions-banner__sparkle" aria-hidden="true">✳</span>
            </div>
            <div className="catalog-heading">
              <div>
                <span className="store-kicker">Precios especiales</span>
                <h2>Promociones</h2>
              </div>
              <span>
                {promotedProducts.length} ofertas
              </span>
            </div>
            {loading ? (
              <div className="catalog-empty">Cargando promociones...</div>
            ) : promotedProducts.length === 0 ? (
              <div className="catalog-empty">
                <strong>Estamos preparando nuevas ofertas.</strong>
                <span>Vuelve pronto para descubrir precios especiales.</span>
              </div>
            ) : (
              <ProductCarousel
                title="Ofertas especiales"
                products={promotedProducts}
                renderProduct={(product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    usdToCup={usdToCup}
                    priceCurrency={priceCurrency}
                    onToggleCurrency={toggleCurrency}
                    onSelectProduct={setSelectedProduct}
                    onAddToCart={addToCart}
                    isFavorite={favoriteProductIds.includes(String(product.id))}
                    onToggleFavorite={toggleFavorite}
                  />
                )}
              />
            )}
          </section>
        )}

        {activeTab === 'encargos' && (
          <section className="service-page order-page">
            <div className="service-intro order-page__intro">
              <span className="store-kicker">
                Compras internacionales por encargo
              </span>
              <h2>Lo encuentras, <em>lo encargamos.</em></h2>
              <p>
                Pega el enlace del artículo que deseas y te enviamos la cotización por WhatsApp.
              </p>
              <div className="order-store-list" aria-label="Tiendas disponibles">
                <span>Amazon</span>
                <span>Shein</span>
                <span>Temu</span>
              </div>
              <div className="order-steps">
                <div><span>01</span><p>Comparte el enlace del producto</p></div>
                <div><span>02</span><p>Recibe tu cotización por WhatsApp</p></div>
                <div><span>03</span><p>Confirma y coordina la entrega</p></div>
              </div>
            </div>

            <div className="service-form-wrap">
              <div className="payment-note">
                <span aria-hidden="true">✦</span>
                <div>
                  <p>
                Modalidad de pago para encargos
              </p>
                  <span>
                Se abona <strong>una parte por adelantado</strong> al confirmar el pedido y{' '}
                <strong>el resto cuando recibes el producto entregado</strong>.
                  </span>
                </div>
              </div>

              <form onSubmit={handleSendCustomOrder} className="service-form">
                <div>
                  <label>
                    Selecciona la tienda
                  </label>
                  <div className="store-choice-grid">
                    {['Amazon', 'Shein', 'Temu'].map((store) => (
                      <button
                        key={store}
                        type="button"
                        onClick={() => setOrderStore(store)}
                        aria-pressed={orderStore === store}
                        className={orderStore === store ? 'is-selected' : ''}
                      >
                        {store}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="custom-product-link">Enlace del producto <span>*</span></label>
                  <input
                    id="custom-product-link"
                    type="url"
                    placeholder="https://..."
                    value={productLink}
                    onChange={(e) => setProductLink(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="custom-order-details">Talla, color, modelo o cantidad</label>
                  <textarea
                    id="custom-order-details"
                    rows={3}
                    placeholder="Ej. Talla M, color negro, 1 unidad"
                    value={orderDetails}
                    onChange={(e) => setOrderDetails(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="custom-order-name">Tu nombre</label>
                  <input
                    id="custom-order-name"
                    type="text"
                    placeholder="Nombre y apellidos"
                    value={orderClientName}
                    onChange={(e) => setOrderClientName(e.target.value)}
                  />
                </div>

                <button type="submit" className="service-submit">
                  Cotizar encargo por WhatsApp <span aria-hidden="true">↗</span>
                </button>
              </form>
            </div>
          </section>
        )}

        {activeTab === 'remesas' && (
          <section className="service-page remittance-page">
            <div className="service-intro remittance-page__intro">
              <span className="store-kicker">
                Envíos desde el exterior
              </span>
              <h2>Tu apoyo, <em>más cerca.</em></h2>
              <p>
                Calcula cuánto reciben en Cuba en <strong>CUP</strong> según la moneda y la tasa del día.
              </p>
              <div className="remittance-mark" aria-hidden="true">
                <span>↗</span>
                <small>ENVIAR CON CONFIANZA</small>
              </div>
              <div className="remittance-promise">
                <span>✓</span>
                <p>Consulta la tasa y el monto antes de solicitar tu remesa.</p>
              </div>
            </div>

            <div className="service-form-wrap remittance-calculator">
              <div className="calculator-heading">
                <span className="store-kicker">Calculadora</span>
                <h3>Estima tu envío</h3>
                <p>El resultado se calcula con la tasa configurada para hoy.</p>
              </div>
              <form onSubmit={handleSendRemittance} className="service-form">
                <div className="calculator-fields">
                <div>
                  <label htmlFor="remittance-currency">
                    Moneda que envías
                  </label>
                  <select
                    id="remittance-currency"
                    value={selectedCurrency}
                    onChange={(e) => setSelectedCurrency(e.target.value)}
                  >
                    {remittanceRates.map((rate) => (
                      <option key={rate.code} value={rate.code}>
                        {rate.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="remittance-amount">
                    Monto a enviar ({selectedCurrency})
                  </label>
                  <input
                    id="remittance-amount"
                    type="number"
                    step="any"
                    min="1"
                    value={sendAmount}
                    onChange={(e) => setSendAmount(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="remittance-result">
                <div>
                  <span>Tasa del día</span>
                  <strong>
                    {activeRateObj
                      ? `1 ${activeRateObj.code} = ${activeRateObj.cup_per_unit} CUP`
                      : 'Sin tasa configurada'}
                  </strong>
                </div>
                <div>
                  <span>Reciben en Cuba</span>
                  <strong className="remittance-total">
                    {cupToReceive.toLocaleString('es-ES')} CUP
                  </strong>
                </div>
              </div>

              <div className="remittance-contact">
                <input
                  type="text"
                  aria-label="Nombre de quien envía (opcional)"
                  placeholder="Nombre de quien envía (opcional)"
                  value={remitSenderName}
                  onChange={(e) => setRemitSenderName(e.target.value)}
                />
                <input
                  type="text"
                  aria-label="Nombre, tarjeta o teléfono en Cuba"
                  placeholder="Nombre / tarjeta o teléfono en Cuba"
                  value={remitReceiverInfo}
                  onChange={(e) => setRemitReceiverInfo(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="service-submit"
              >
                Solicitar remesa por WhatsApp <span aria-hidden="true">↗</span>
              </button>
              </form>
            </div>
          </section>
        )}

        {activeTab === 'seguimiento' && (
          <section className="tracking-page">
            <div className="tracking-page__intro">
              <span className="store-kicker">Encargos internacionales</span>
              <h2>Sigue tu encargo <em>paso a paso.</em></h2>
              <p>
                Introduce el código privado que te compartió La Tiendita para consultar
                las actualizaciones de tu envío.
              </p>
            </div>

            <form className="tracking-lookup" onSubmit={handleTrackingSubmit}>
              <label htmlFor="tracking-code">Código de seguimiento</label>
              <div className="tracking-lookup__row">
                <input
                  id="tracking-code"
                  type="text"
                  autoComplete="off"
                  placeholder="Ej. LT-A1B2C3..."
                  value={trackingCode}
                  onChange={(event) => setTrackingCode(event.target.value)}
                  required
                />
                <button type="submit" disabled={trackingLoading}>
                  {trackingLoading ? 'Buscando...' : 'Consultar estado'}
                </button>
              </div>
              <span>El código solo permite ver el estado y las actualizaciones del encargo asociado.</span>
            </form>

            {trackingError && (
              <div className="tracking-message" role="status">
                {trackingError}
              </div>
            )}

            {trackingResult && (
              <div className="tracking-result">
                <div className="tracking-result__heading">
                  <span className="store-kicker">Estado actual</span>
                  <h3>{getTrackingStageLabel(trackingResult.status)}</h3>
                </div>
                <ol className="tracking-timeline">
                  {customOrderTrackingStages.map((stage) => {
                    const event = [...(trackingResult.events || [])]
                      .reverse()
                      .find((item) => item.status === stage.value);
                    const reachedStage = (trackingResult.events || []).some(
                      (item) => item.status === stage.value
                    );
                    return (
                      <li
                        key={stage.value}
                        className={reachedStage ? 'is-reached' : ''}
                      >
                        <span className="tracking-timeline__marker" aria-hidden="true" />
                        <div>
                          <strong>{stage.label}</strong>
                          {event?.created_at && (
                            <time dateTime={event.created_at}>
                              {new Date(event.created_at).toLocaleString('es-ES')}
                            </time>
                          )}
                          {event?.note && <p>{event.note}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </section>
        )}
      </main>

      <ProductModal
        key={selectedProduct?.id ?? 'no-selected-product'}
        product={selectedProduct}
        usdToCup={usdToCup}
        priceCurrency={priceCurrency}
        onToggleCurrency={toggleCurrency}
        onClose={() => setSelectedProduct(null)}
        onOrderSingle={handleOrderSingleProduct}
        onAddToCart={addToCart}
      />

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        cartCount={cartCount}
        usdToCup={usdToCup}
        priceCurrency={priceCurrency}
        onUpdateQty={updateQty}
        customerName={customerName}
        onChangeCustomerName={setCustomerName}
        deliveryAddress={deliveryAddress}
        onChangeDeliveryAddress={setDeliveryAddress}
        onSubmitOrder={handleSendCatalogOrder}
      />

      <footer className="store-footer">
        <span>LA TIENDITA</span>
        <span>Hecho para encontrar algo especial · Todos los derechos reservados</span>
        <a
          className="store-footer__creator"
          href="https://nexo-app-teal-six.vercel.app"
          target="_blank"
          rel="noopener noreferrer"
        >
          Sitio creado por Nexo
        </a>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Storefront />} />
        <Route path="/seguimiento" element={<Storefront initialTab="seguimiento" />} />
        <Route path="/admin" element={<Admin />} />
      </Routes>
    </BrowserRouter>
  );
}