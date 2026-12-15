import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';; // Ajusta la ruta si tu archivo está en otro lugar
import { getProductDiscount } from '../utils/productPricing';
import { getProductVariants, parseVariantStockText } from '../utils/productVariants';
import { customOrderTrackingStages, getTrackingStageLabel } from '../utils/orderTracking';
import { storeConfig } from '../config/storeConfig';

const suggestedCategories = [
  'Accesorios',
  'Belleza',
  'Hogar',
  'Ropa',
  'Tecnología',
  'Otros',
];

export default function Admin() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // Tasas y remesas
  const [usdToCup, setUsdToCup] = useState(350);
  const [savingRate, setSavingRate] = useState(false);
  const [rateMsg, setRateMsg] = useState('');

  const [remittanceRates, setRemittanceRates] = useState([]);
  const [newCode, setNewCode] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newCupPerUnit, setNewCupPerUnit] = useState('');

  // Productos
  const [products, setProducts] = useState([]);
  const [productSearch, setProductSearch] = useState('');
  const [orderMessage, setOrderMessage] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');
  const [category, setCategory] = useState('Otros');
  const [carouselName, setCarouselName] = useState('');
  const [stockQuantity, setStockQuantity] = useState('0');
  const [variantOptions, setVariantOptions] = useState('');
  const [variantStockText, setVariantStockText] = useState('');
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [currentImageUrl, setCurrentImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  // Pedidos
  const [orders, setOrders] = useState([]);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('active');
  const [trackingDrafts, setTrackingDrafts] = useState({});
  const [savingTrackingOrderId, setSavingTrackingOrderId] = useState(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;

    loadAllData();

    const ordersChannel = supabase
      .channel('admin-orders-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => loadOrders()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ordersChannel);
    };
  }, [session]);

  async function loadAllData() {
    await Promise.all([
      loadSettings(),
      loadRemittanceRates(),
      loadProducts(),
      loadOrders(),
    ]);
  }

  async function loadSettings() {
    const { data } = await supabase
      .from('store_settings')
      .select('usd_to_cup')
      .eq('id', 'main')
      .single();

    if (data?.usd_to_cup) {
      setUsdToCup(Number(data.usd_to_cup));
    }
  }

  async function handleSaveUsdRate(e) {
    e.preventDefault();
    const numericRate = Number(usdToCup);
    if (!numericRate || numericRate <= 0) return;

    setSavingRate(true);
    setRateMsg('');

    const { error } = await supabase
      .from('store_settings')
      .upsert({
        id: 'main',
        usd_to_cup: numericRate,
        updated_at: new Date().toISOString(),
      });

    setSavingRate(false);
    if (error) {
      setRateMsg('Error al guardar la tasa: ' + error.message);
    } else {
      setRateMsg('Tasa del dólar actualizada para toda la tienda.');
    }
  }

  async function loadRemittanceRates() {
    const { data } = await supabase
      .from('remittance_rates')
      .select('*')
      .order('code', { ascending: true });

    if (data) setRemittanceRates(data);
  }

  function updateLocalRemittanceField(code, field, value) {
    setRemittanceRates((prev) =>
      prev.map((item) => (item.code === code ? { ...item, [field]: value } : item))
    );
  }

  async function saveRemittanceRow(row) {
    const cupVal = Number(row.cup_per_unit);
    if (!cupVal || cupVal <= 0) return;

    const { error } = await supabase
      .from('remittance_rates')
      .update({
        label: row.label,
        cup_per_unit: cupVal,
        active: Boolean(row.active),
        updated_at: new Date().toISOString(),
      })
      .eq('code', row.code);

    if (!error) {
      setRateMsg(`Moneda ${row.code} actualizada.`);
      loadRemittanceRates();
    }
  }

  async function handleAddRemittanceCurrency(e) {
    e.preventDefault();
    const cleanCode = newCode.trim().toUpperCase();
    const cleanLabel = newLabel.trim();
    const cupVal = Number(newCupPerUnit);

    if (!cleanCode || !cleanLabel || !cupVal || cupVal <= 0) return;

    const { error } = await supabase
      .from('remittance_rates')
      .upsert({
        code: cleanCode,
        label: cleanLabel,
        cup_per_unit: cupVal,
        active: true,
        updated_at: new Date().toISOString(),
      });

    if (!error) {
      setNewCode('');
      setNewLabel('');
      setNewCupPerUnit('');
      setRateMsg(`Moneda ${cleanCode} agregada.`);
      loadRemittanceRates();
    }
  }

  async function loadProducts() {
    const { data } = await supabase
      .from('products')
      .select('*')
      .order('id', { ascending: false });

    if (data) setProducts(data);
  }

  async function loadOrders() {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setOrderMessage(`No se pudieron cargar los pedidos: ${error.message}`);
      return;
    }

    if (data) setOrders(data);
  }

  function updateTrackingDraft(orderId, field, value) {
    setTrackingDrafts((current) => ({
      ...current,
      [orderId]: {
        ...current[orderId],
        [field]: value,
      },
    }));
  }

  function createTrackingCode() {
    if (!window.crypto?.getRandomValues) {
      throw new Error('Este navegador no permite generar un código seguro. Actualiza el navegador e inténtalo de nuevo.');
    }

    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    const token = [...bytes]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    return `LT-${token}`;
  }

  async function saveCustomOrderTracking(event, order) {
    event.preventDefault();
    if (savingTrackingOrderId === order.id) return;

    const draft = trackingDrafts[order.id] || {};
    let trackingCode = order.tracking_code || draft.code;

    setSavingTrackingOrderId(order.id);
    try {
      if (!trackingCode) {
        trackingCode = createTrackingCode();
        updateTrackingDraft(order.id, 'code', trackingCode);
      }

      const { data, error } = await supabase.rpc(
        'admin_update_custom_order_tracking',
        {
          p_order_id: order.id,
          p_tracking_code: trackingCode,
          p_status: draft.status || order.tracking_status || 'request_received',
          p_note: draft.note || '',
        }
      );
      if (error) throw error;

      setOrders((current) =>
        current.map((item) =>
          item.id === order.id
            ? {
                ...item,
                tracking_code: data.tracking_code,
                tracking_status: data.tracking_status,
              }
            : item
        )
      );
      setTrackingDrafts((current) => ({
        ...current,
        [order.id]: { ...current[order.id], code: '', note: '' },
      }));
      setOrderMessage(
        order.tracking_code
          ? `Seguimiento actualizado: ${getTrackingStageLabel(data.tracking_status)}.`
          : 'Código de seguimiento creado. Comparte el enlace privado con el cliente.'
      );
    } catch (error) {
      console.error('Error al guardar el seguimiento del encargo:', error);
      const errorMessage = error?.message || String(error);
      const isNetworkError =
        error instanceof TypeError ||
        /networkerror|failed to fetch|fetch failed/i.test(errorMessage);

      setOrderMessage(
        isNetworkError
          ? 'No se pudo conectar con Supabase para confirmar el seguimiento. El código generado se conserva; vuelve a intentarlo con el mismo botón cuando la conexión funcione. Si la primera solicitud sí llegó a guardarse, el mismo código permitirá completar el intento sin crear otro.'
          : `No se pudo guardar el seguimiento del encargo: ${errorMessage}`
      );
    } finally {
      setSavingTrackingOrderId(null);
    }
  }

  async function copyTrackingLink(order) {
    const trackingUrl = new URL('/seguimiento', window.location.origin);
    trackingUrl.searchParams.set('codigo', order.tracking_code);

    try {
      await navigator.clipboard.writeText(trackingUrl.toString());
      setOrderMessage('Enlace privado copiado. Envíalo al cliente por WhatsApp.');
    } catch (error) {
      console.error('No se pudo copiar el enlace de seguimiento:', error);
      setOrderMessage('No se pudo copiar el enlace. Ábrelo y cópialo desde la barra del navegador.');
    }
  }

  async function toggleOrderCompleted(order) {
    const nextStatus = order.status === 'completed' ? 'pending' : 'completed';
    const { data, error } = await supabase
      .from('orders')
      .update({ status: nextStatus })
      .eq('id', order.id)
      .select('id, status')
      .maybeSingle();

    if (error) {
      setOrderMessage(`No se pudo actualizar el pedido #${order.id}: ${error.message}`);
      return;
    }
    if (!data) {
      await loadOrders();
      setOrderMessage(`No se actualizó el pedido #${order.id}. Comprueba los permisos de edición en Supabase.`);
      return;
    }

    setOrders((current) =>
      current.map((item) =>
        item.id === order.id ? { ...item, status: data.status } : item
      )
    );
    setOrderMessage(
      data.status === 'completed'
        ? `Pedido #${order.id} marcado como cumplido.`
        : `Pedido #${order.id} volvió a estar pendiente.`
    );
  }

  async function archiveCompletedOrder(order) {
    if (order.status !== 'completed') return;

    const confirmed = window.confirm(
      `¿Archivar el pedido cumplido #${order.id}? Desaparecerá de la lista activa, pero seguirá contando en los informes de ventas.`
    );
    if (!confirmed) return;

    const { data, error } = await supabase
      .from('orders')
      .update({ status: 'archived' })
      .eq('id', order.id)
      .eq('status', 'completed')
      .select('id, status')
      .maybeSingle();
    if (error) {
      setOrderMessage(`No se pudo archivar el pedido #${order.id}: ${error.message}`);
      return;
    }
    if (!data) {
      await loadOrders();
      setOrderMessage(`No se archivó el pedido #${order.id}. Comprueba que siga cumplido y vuelve a intentarlo.`);
      return;
    }

    setOrders((current) =>
      current.map((item) =>
        item.id === order.id ? { ...item, status: 'archived' } : item
      )
    );
    setOrderMessage(`Pedido #${order.id} archivado. Sus ventas e ingresos permanecen en el resumen.`);
  }

  async function restoreArchivedOrder(order) {
    if (order.status !== 'archived') return;

    const { data, error } = await supabase
      .from('orders')
      .update({ status: 'completed' })
      .eq('id', order.id)
      .eq('status', 'archived')
      .select('id, status')
      .maybeSingle();
    if (error) {
      setOrderMessage(`No se pudo restaurar el pedido #${order.id}: ${error.message}`);
      return;
    }
    if (!data) {
      await loadOrders();
      setOrderMessage(`No se pudo restaurar el pedido #${order.id}. Vuelve a cargar e inténtalo otra vez.`);
      return;
    }

    setOrders((current) =>
      current.map((item) =>
        item.id === order.id ? { ...item, status: 'completed' } : item
      )
    );
    setOrderMessage(`Pedido #${order.id} restaurado a la lista de cumplidos.`);
  }

  async function deletePendingOrder(order) {
    if (order.status === 'completed' || order.status === 'archived') return;

    const confirmed = window.confirm(
      `¿Eliminar el pedido pendiente #${order.id} de ${order.customer_name || 'cliente sin nombre'}? Esta acción no se puede deshacer.`
    );
    if (!confirmed) return;

    const { error } = await supabase
      .from('orders')
      .delete()
      .eq('id', order.id)
      .eq('status', 'pending');
    if (error) {
      setOrderMessage(`No se pudo eliminar el pedido #${order.id}: ${error.message}`);
      return;
    }

    setOrders((current) => current.filter((item) => item.id !== order.id));
    setOrderMessage(`Pedido pendiente #${order.id} eliminado.`);
  }

  function getOrderTypeLabel(orderType) {
    return {
      product: 'Producto',
      cart: 'Carrito',
      custom: 'Encargo',
      remittance: 'Remesa',
      catalog: 'Pedido anterior',
    }[orderType] || 'Pedido';
  }

  function getOrderSummary(order) {
    const details =
      order.details && typeof order.details === 'object' ? order.details : {};
    const items = Array.isArray(details.items) ? details.items : [];
    const itemSummary = items
      .map((item) => `${item.quantity || 1} × ${item.name}`)
      .join(', ');

    if (order.order_type === 'custom') {
      return [
        details.store,
        details.product_url,
        details.specifications,
      ]
        .filter(Boolean)
        .join(' · ');
    }

    if (order.order_type === 'remittance') {
      return [
        details.currency_label,
        details.rate_cup_per_unit
          ? `Tasa: ${details.rate_cup_per_unit} CUP`
          : '',
        details.total_cup
          ? `Reciben: ${Number(details.total_cup).toLocaleString('es-ES')} CUP`
          : '',
        details.recipient ? `Destinatario: ${details.recipient}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
    }

    return [
      itemSummary,
      details.delivery_address ? `Entrega: ${details.delivery_address}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setAuthError(error.message);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  async function uploadImage(file) {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;
    const filePath = `items/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('products')
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from('products').getPublicUrl(filePath);
    return data.publicUrl;
  }

  function resetForm() {
    setName('');
    setPrice('');
    setOriginalPrice('');
    setCategory('Otros');
    setCarouselName('');
    setStockQuantity('0');
    setVariantOptions('');
    setVariantStockText('');
    setDescription('');
    setImageFile(null);
    setEditingId(null);
    setCurrentImageUrl('');
  }

  async function handleProductSubmit(e) {
    e.preventDefault();
    const numericPrice = Number(price);
    if (!name.trim() || Number.isNaN(numericPrice) || numericPrice < 0) return;
    const numericStock = stockQuantity === '' ? null : Number(stockQuantity);
    if (
      numericStock !== null &&
      (!Number.isInteger(numericStock) || numericStock < 0)
    ) {
      alert('El stock debe ser un número entero igual o mayor que cero.');
      return;
    }
    const productVariants = getProductVariants({ variant_options: variantOptions });
    const parsedVariantStock = parseVariantStockText(variantStockText, productVariants);
    if (variantStockText.trim() && parsedVariantStock.errors.length > 0) {
      alert(`${parsedVariantStock.errors.join('\n')}\nUsa el formato: Opción:cantidad, por ejemplo: S:5, M:3, L:0`);
      return;
    }

    const numericOriginalPrice = originalPrice === '' ? null : Number(originalPrice);
    if (
      numericOriginalPrice !== null &&
      (!Number.isFinite(numericOriginalPrice) || numericOriginalPrice <= numericPrice)
    ) {
      alert('El precio original debe ser mayor que el precio actual.');
      return;
    }

    setUploading(true);
    try {
      let imageUrl = currentImageUrl;
      if (imageFile) {
        imageUrl = await uploadImage(imageFile);
      }

      const payload = {
        name: name.trim(),
        price: numericPrice,
        compare_at_price: numericOriginalPrice,
        category: category.trim() || 'Otros',
        carousel_name: carouselName.trim() || null,
        stock_quantity: numericStock,
        variant_options: variantOptions.trim() || null,
        variant_stock: productVariants.length > 0 ? parsedVariantStock.stock : {},
        description: description.trim(),
        image_url: imageUrl,
      };

      const savedWithout = [];
      const productPayload = { ...payload };
      let saveResult;

      for (let attempt = 0; attempt < 6; attempt += 1) {
        saveResult = editingId
          ? await supabase
              .from('products')
              .update(productPayload)
              .eq('id', editingId)
          : await supabase.from('products').insert(productPayload);

        if (!saveResult.error) break;

        const errorMessage = saveResult.error.message.toLowerCase();
        const missingComparePrice =
          errorMessage.includes('compare_at_price') && errorMessage.includes('column');
        const missingCategory =
          errorMessage.includes('category') && errorMessage.includes('column');
        const missingCarouselName =
          errorMessage.includes('carousel_name') && errorMessage.includes('column');
        const missingStock =
          errorMessage.includes('stock_quantity') && errorMessage.includes('column');
        const missingVariants =
          errorMessage.includes('variant_options') && errorMessage.includes('column');
        const missingVariantStock =
          errorMessage.includes('variant_stock') && errorMessage.includes('column');

        if (missingComparePrice && numericOriginalPrice === null) {
          delete productPayload.compare_at_price;
          savedWithout.push('promociones');
          continue;
        }

        if (missingCategory && (category.trim() || 'Otros') === 'Otros') {
          delete productPayload.category;
          savedWithout.push('categorías');
          continue;
        }

        if (missingCarouselName) {
          if (carouselName.trim()) {
            throw new Error(
              'Falta la columna carousel_name en Supabase. Ejecuta la migración 20261214060000_add_product_carousel.sql antes de asignar productos a carruseles.'
            );
          }
          delete productPayload.carousel_name;
          savedWithout.push('carruseles');
          continue;
        }

        if (missingStock) {
          if (numericStock !== null) {
            throw new Error(
              'Falta la columna stock_quantity en Supabase. Ejecuta la migración 20261214070000_add_product_inventory_and_variants.sql antes de guardar el stock.'
            );
          }
          delete productPayload.stock_quantity;
          savedWithout.push('inventario');
          continue;
        }

        if (missingVariants) {
          if (variantOptions.trim()) {
            throw new Error(
              'Falta la columna variant_options en Supabase. Ejecuta la migración 20261214070000_add_product_inventory_and_variants.sql antes de guardar tallas u opciones.'
            );
          }
          delete productPayload.variant_options;
          savedWithout.push('tallas y opciones');
          continue;
        }

        if (missingVariantStock) {
          if (productVariants.length > 0) {
            throw new Error(
              'Falta la columna variant_stock en Supabase. Ejecuta la migración 20261214080000_add_variant_stock.sql antes de guardar cantidades por talla.'
            );
          }
          delete productPayload.variant_stock;
          savedWithout.push('inventario por opción');
          continue;
        }

        if (missingCategory) {
          throw new Error(
            'Falta la columna category en Supabase. Ejecuta la migración 20261214010000_add_product_category.sql antes de asignar categorías.'
          );
        }

        if (missingComparePrice) {
          throw new Error(
            'Falta la columna compare_at_price en Supabase. Ejecuta la migración de promociones antes de guardar un precio rebajado.'
          );
        }

        throw saveResult.error;
      }

      if (saveResult?.error) throw saveResult.error;
      resetForm();
      await loadProducts();
      if (savedWithout.length > 0) {
        setRateMsg(`Producto guardado. Para habilitar ${savedWithout.join(' y ')}, actualiza el esquema de Supabase y vuelve a cargar el panel.`);
      }
    } catch (err) {
      const message =
        err.message?.includes('compare_at_price') &&
        err.message.toLowerCase().includes('column')
          ? 'Tu base de datos todavía no tiene el campo de promociones. Ejecuta el SQL de supabase/migrations/20261214000000_add_compare_at_price.sql en el editor SQL de Supabase y vuelve a intentarlo. Error: ' +
            err.message
          : err.message;
      alert('Error guardando producto: ' + message);
    } finally {
      setUploading(false);
    }
  }

  function startEdit(prod) {
    setEditingId(prod.id);
    setName(prod.name || '');
    setPrice(prod.price ?? '');
    setOriginalPrice(prod.compare_at_price ?? '');
    setCategory(prod.category || 'Otros');
    setCarouselName(prod.carousel_name || '');
    setStockQuantity(
      prod.stock_quantity === null || prod.stock_quantity === undefined
        ? ''
        : String(prod.stock_quantity)
    );
    setVariantOptions(prod.variant_options || '');
    setVariantStockText(
      prod.variant_stock && typeof prod.variant_stock === 'object'
        ? Object.entries(prod.variant_stock)
            .map(([variant, quantity]) => `${variant}:${quantity}`)
            .join(', ')
        : ''
    );
    setDescription(prod.description || '');
    setCurrentImageUrl(prod.image_url || '');
    setImageFile(null);
  }

  async function handleDeleteProduct(id) {
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (!error) loadProducts();
  }

  function formatCup(usdAmount) {
    const total = Number(usdAmount || 0) * Number(usdToCup || 0);
    return `${Math.round(total).toLocaleString('es-ES')} CUP`;
  }

  const filteredProducts = useMemo(() => {
    const query = productSearch.trim().toLocaleLowerCase('es');
    if (!query) return products;

    return products.filter((product) =>
      [
        product.name,
        product.category,
        product.description,
        product.carousel_name,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLocaleLowerCase('es').includes(query))
    );
  }, [products, productSearch]);

  const filteredOrders = useMemo(() => {
    const query = orderSearch.trim().toLocaleLowerCase('es');
    return orders.filter((order) => {
      if (orderStatusFilter === 'active' && order.status === 'archived') {
        return false;
      }
      if (
        ['pending', 'completed', 'archived'].includes(orderStatusFilter) &&
        order.status !== orderStatusFilter
      ) {
        return false;
      }

      if (!query) return true;
      const searchableValues = [
        order.id,
        order.customer_name,
        order.order_type,
        getOrderTypeLabel(order.order_type),
        getOrderSummary(order),
        order.total,
        order.currency,
        order.tracking_code,
        order.details && JSON.stringify(order.details),
      ];
      return searchableValues
        .filter(Boolean)
        .some((value) => String(value).toLocaleLowerCase('es').includes(query));
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const salesReport = useMemo(() => {
    const completedOrders = orders.filter(
      (order) => ['completed', 'archived'].includes(order.status)
    );
    const salesOrders = completedOrders.filter(
      (order) => !['custom', 'remittance'].includes(order.order_type)
    );

    function getOrderSalesTotal(order) {
      const savedTotal = Number(order.total);
      if (order.total !== null && order.total !== undefined &&
          Number.isFinite(savedTotal) && savedTotal > 0) {
        return savedTotal;
      }

      const items = Array.isArray(order.details?.items)
        ? order.details.items
        : Array.isArray(order.details)
          ? order.details
          : [];
      return items.reduce((total, item) => {
        const quantity = Number(item.quantity ?? item.qty ?? 1);
        const unitPrice = Number(item.unit_price ?? item.price);
        if (!Number.isFinite(quantity) || !Number.isFinite(unitPrice)) return total;
        return total + quantity * unitPrice;
      }, 0);
    }

    const report = salesOrders.reduce((totals, order) => {
      const amount = getOrderSalesTotal(order);
      if (amount <= 0) return totals;

      const currency = order.currency || 'USD';
      totals.revenueByCurrency[currency] =
        (totals.revenueByCurrency[currency] || 0) + amount;
      const items = Array.isArray(order.details?.items)
        ? order.details.items
        : Array.isArray(order.details)
          ? order.details
          : [];
      const itemQuantity = items.reduce((count, item) => {
        const quantity = Number(item.quantity ?? item.qty ?? 1);
        return count + (Number.isFinite(quantity) ? Math.max(0, quantity) : 0);
      }, 0);
      totals.unitsSold += itemQuantity || 1;
      return totals;
    }, { revenueByCurrency: {}, unitsSold: 0 });

    return {
      pendingCount: orders.filter((order) => order.status === 'pending').length,
      completedCount: completedOrders.length,
      unitsSold: report.unitsSold,
      revenueByCurrency: report.revenueByCurrency,
    };
  }, [orders]);

  if (!session) {
    return (
      <div className="admin-login">
        <div className="admin-login__art">
          <img
            src={storeConfig.logoUrl}
            alt="Logo de La Tiendita"
            className="admin-login__brandmark"
          />
          <span className="admin-login__eyebrow">LA TIENDITA · GESTIÓN</span>
          <h1>Todo en orden.<br /><em>Todo en tus manos.</em></h1>
          <p>Administra el catálogo, actualiza tus precios y acompaña cada pedido desde un solo lugar.</p>
          <div className="admin-login__art-note"><span>01</span> Un espacio privado para tu tienda</div>
        </div>
        <form
          onSubmit={handleLogin}
          className="admin-login__form"
        >
          <span className="store-kicker">Bienvenida de nuevo</span>
          <h2>Iniciar sesión</h2>
          <p className="admin-login__hint">Accede al panel de administración de La Tiendita.</p>
          <label htmlFor="admin-email">Correo electrónico</label>
          <input
            id="admin-email"
            type="email"
            placeholder="nombre@correo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            required
          />
          <label htmlFor="admin-password">Contraseña</label>
          <input
            id="admin-password"
            type="password"
            placeholder="Tu contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
          {authError && <p className="admin-login__error" role="alert">{authError}</p>}
          <button type="submit">Entrar al panel <span aria-hidden="true">↗</span></button>
          <span className="admin-login__secure">Acceso privado · La Tiendita</span>
        </form>
      </div>
    );
  }

  return (
    <div className="admin-dashboard">
      <header className="admin-topbar">
        <div className="admin-topbar__brand">
          <img
            src={storeConfig.logoUrl}
            alt="Logo de La Tiendita"
            className="admin-topbar__mark"
          />
          <div>
          <span className="admin-dashboard__eyebrow">LA TIENDITA · BACK OFFICE</span>
          <h1>Panel de administración</h1>
          <p className="text-sm text-neutral-400">
            Gestiona tu catálogo, tus tasas y los pedidos de tu tienda.
          </p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="admin-logout"
        >
          Cerrar sesión <span aria-hidden="true">↗</span>
        </button>
      </header>

      {rateMsg && (
        <div className="admin-alert" role="status">
          {rateMsg}
        </div>
      )}

      <section className="admin-panel admin-sales-report" aria-labelledby="admin-sales-title">
        <div className="admin-panel__heading">
          <span className="admin-section-index">00</span>
          <div>
            <h2 id="admin-sales-title">Resumen de ventas</h2>
            <p>Resumen acumulado de productos y carritos marcados como cumplidos.</p>
          </div>
        </div>
        <div className="admin-sales-report__grid">
          <article className="admin-sales-metric">
            <span>Pedidos pendientes</span>
            <strong>{salesReport.pendingCount}</strong>
          </article>
          <article className="admin-sales-metric">
            <span>Ventas cumplidas</span>
            <strong>{salesReport.completedCount}</strong>
          </article>
          <article className="admin-sales-metric">
            <span>Unidades vendidas</span>
            <strong>{salesReport.unitsSold}</strong>
          </article>
          <article className="admin-sales-metric">
            <span>Ingresos acumulados</span>
            {Object.keys(salesReport.revenueByCurrency).length ? (
              Object.entries(salesReport.revenueByCurrency).map(([currency, total]) => (
                <strong key={currency}>
                  {total.toLocaleString('es-ES', {
                    minimumFractionDigits: currency === 'USD' ? 2 : 0,
                    maximumFractionDigits: 2,
                  })}{' '}
                  {currency}
                </strong>
              ))
            ) : (
              <strong>Sin ventas cumplidas</strong>
            )}
          </article>
        </div>
      </section>

      {/* Tasa del dólar actual */}
      <section className="admin-panel admin-rate-panel">
        <div className="admin-panel__heading">
          <span className="admin-section-index">01</span>
          <div>
            <h2>Tasa de cambio</h2>
            <p>
          Al cambiar este valor, los productos en moneda nacional se calculan automáticamente en función del dólar actual.
            </p>
          </div>
        </div>
        <form onSubmit={handleSaveUsdRate} className="admin-rate-form">
          <input
            type="number"
            step="any"
            min="1"
            value={usdToCup}
            onChange={(e) => setUsdToCup(e.target.value)}
            aria-label="CUP por un USD"
            required
          />
          <span className="admin-rate-unit">CUP por 1 USD</span>
          <button
            type="submit"
            disabled={savingRate}
            className="admin-primary-button"
          >
            {savingRate ? 'Guardando...' : 'Guardar tasa USD'}
          </button>
        </form>
      </section>

      {/* Tasas de remesas por moneda */}
      <section className="admin-panel admin-remittance-panel">
        <div className="admin-panel__heading">
          <span className="admin-section-index">02</span>
          <div>
          <h2>Tasas de remesas</h2>
          <p>
            Define cuántos CUP recibe aquí en Cuba por cada 1 unidad enviada desde el exterior.
          </p>
          </div>
        </div>

        <div className="admin-remittance-list">
          {remittanceRates.map((row) => (
            <div
              key={row.code}
              className="admin-remittance-row"
            >
              <span className="md:col-span-1 font-bold text-pink-300 text-sm">
                {row.code}
              </span>
              <input
                type="text"
                value={row.label}
                onChange={(e) => updateLocalRemittanceField(row.code, 'label', e.target.value)}
                aria-label={`Nombre de la moneda ${row.code}`}
              />
              <div className="md:col-span-3 flex items-center gap-2">
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  value={row.cup_per_unit}
                  onChange={(e) =>
                    updateLocalRemittanceField(row.code, 'cup_per_unit', e.target.value)
                  }
                  aria-label={`Tasa CUP para ${row.code}`}
                />
                <span className="text-xs text-neutral-400 shrink-0">CUP</span>
              </div>
              <label className="admin-active-toggle">
                <input
                  type="checkbox"
                  checked={Boolean(row.active)}
                  onChange={(e) => updateLocalRemittanceField(row.code, 'active', e.target.checked)}
                />
                Activa
              </label>
              <button
                type="button"
                onClick={() => saveRemittanceRow(row)}
                className="admin-secondary-button"
              >
                Guardar
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddRemittanceCurrency} className="admin-add-remittance-form">
          <input
            type="text"
            placeholder="Código (ej. GBP)"
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            aria-label="Código de moneda"
            required
          />
          <input
            type="text"
            placeholder="Nombre (ej. Libra esterlina)"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            aria-label="Nombre de la moneda"
            required
          />
          <input
            type="number"
            step="any"
            min="0.01"
            placeholder="CUP por 1 unidad"
            value={newCupPerUnit}
            onChange={(e) => setNewCupPerUnit(e.target.value)}
            aria-label="Tasa CUP por unidad"
            required
          />
          <button
            type="submit"
            className="admin-primary-button"
          >
            + Agregar moneda
          </button>
        </form>
      </section>

      {/* Productos */}
      <section className="admin-products">
        <form
          onSubmit={handleProductSubmit}
          className="admin-panel admin-product-form"
        >
          <h2 className="text-lg font-semibold text-pink-300">
            {editingId ? 'Editar producto' : 'Nuevo producto'}
          </h2>
          <input
            type="text"
            placeholder="Nombre del producto"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Nombre del producto"
            required
          />
          <input
            type="number"
            step="any"
            min="0"
            placeholder="Precio actual en USD (ej. 15)"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            aria-label="Precio actual en USD"
            required
          />
          <div className="space-y-1">
            <label htmlFor="original-price" className="block text-xs font-medium text-neutral-300">
              Precio original en USD (opcional)
            </label>
            <input
              id="original-price"
              type="number"
              step="any"
              min="0"
              placeholder="Déjalo vacío si no está en oferta"
              value={originalPrice}
              onChange={(e) => setOriginalPrice(e.target.value)}
              aria-label="Precio original en USD"
            />
            {originalPrice !== '' && Number(originalPrice) > Number(price) && (
              <p className="text-xs text-pink-200">
                Descuento: {Math.round(((Number(originalPrice) - Number(price)) / Number(originalPrice)) * 100)}%
              </p>
            )}
          </div>
          <div className="space-y-1">
            <label htmlFor="product-category" className="block text-xs font-medium text-neutral-300">
              Categoría
            </label>
            <input
              id="product-category"
              type="text"
              list="product-category-options"
              placeholder="Ej. Ropa, Belleza, Hogar"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Categoría del producto"
            />
            <datalist id="product-category-options">
              {[...new Set([
                ...suggestedCategories,
                ...products.map((product) => product.category).filter(Boolean),
              ])]
                .sort((a, b) => a.localeCompare(b, 'es'))
                .map((option) => <option key={option} value={option} />)}
            </datalist>
          </div>
          <div className="space-y-1">
            <label htmlFor="product-carousel" className="block text-xs font-medium text-neutral-300">
              Carrusel (opcional)
            </label>
            <input
              id="product-carousel"
              type="text"
              list="product-carousel-options"
              placeholder="Vacío = mostrar en cuadrícula"
              value={carouselName}
              onChange={(e) => setCarouselName(e.target.value)}
              aria-label="Nombre del carrusel del producto"
            />
            <datalist id="product-carousel-options">
              {[...new Set(products.map((product) => product.carousel_name?.trim()).filter(Boolean))]
                .sort((a, b) => a.localeCompare(b, 'es'))
                .map((option) => <option key={option} value={option} />)}
            </datalist>
            <p className="admin-form-hint">
              Usa el mismo nombre para agrupar productos. Déjalo vacío para usar la cuadrícula normal.
            </p>
          </div>
          <div className="space-y-1">
            <label htmlFor="product-stock" className="block text-xs font-medium text-neutral-300">
              Unidades disponibles
            </label>
            <input
              id="product-stock"
              type="number"
              min="0"
              step="1"
              placeholder="Ej. 12"
              value={stockQuantity}
              onChange={(e) => setStockQuantity(e.target.value)}
              aria-label="Unidades disponibles en stock"
            />
            <p className="admin-form-hint">
              En productos antiguos puedes dejarlo vacío hasta confirmar el inventario.
            </p>
          </div>
          <div className="space-y-1">
            <label htmlFor="product-variants" className="block text-xs font-medium text-neutral-300">
              Tallas, números u opciones
            </label>
            <textarea
              id="product-variants"
              placeholder="Ej. XS, S, M, L, XL o 36, 37, 38"
              value={variantOptions}
              onChange={(e) => setVariantOptions(e.target.value)}
              rows={2}
              aria-label="Tallas, números u opciones disponibles"
            />
            <p className="admin-form-hint">
              Separa cada opción con coma. El cliente deberá elegir una antes de pedir.
            </p>
          </div>
          {variantOptions.trim() && (
            <div className="space-y-1">
              <label htmlFor="product-variant-stock" className="block text-xs font-medium text-neutral-300">
                Stock por opción
              </label>
              <textarea
                id="product-variant-stock"
                placeholder="Ej. XS:2, S:5, M:8, L:0"
                value={variantStockText}
                onChange={(e) => setVariantStockText(e.target.value)}
                rows={2}
                aria-label="Cantidad disponible por talla, número u opción"
              />
              <p className="admin-form-hint">
                Usa formato opción:cantidad. Una opción con 0 se muestra agotada.
              </p>
            </div>
          )}
          {price !== '' && (
            <p className="text-xs text-pink-200">
              Equivalente actual: <strong>${Number(price || 0).toFixed(2)} USD</strong> ·{' '}
              <strong>{formatCup(price)}</strong>
            </p>
          )}
          <textarea
            placeholder="Descripción"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            aria-label="Descripción"
          />
         <div>
            <span className="block text-xs font-medium text-neutral-300">
              Foto del producto
            </span>

            <label className="flex flex-col items-center justify-center w-full h-36 border-2 border-dashed border-pink-500/40 rounded-xl bg-neutral-800/60 hover:bg-neutral-800 hover:border-pink-400 transition cursor-pointer p-4 text-center">
              {imageFile || currentImageUrl ? (
                <div className="flex items-center gap-3">
                  <img
                    src={imageFile ? URL.createObjectURL(imageFile) : currentImageUrl}
                    alt="Vista previa"
                    className="w-24 h-24 rounded-lg object-cover border border-pink-400/50"
                  />
                  <div className="text-left">
                    <p className="text-xs font-medium text-pink-300">
                      {imageFile ? imageFile.name : 'Imagen actual'}
                    </p>
                    <p className="text-[11px] text-neutral-400 mt-1">
                      Toca aquí para cambiar la foto
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <span className="text-sm font-semibold text-pink-300">
                    + Seleccionar foto desde tu dispositivo
                  </span>
                  <span className="text-xs text-neutral-400 mt-1">
                    JPG, PNG o WEBP
                  </span>
                </>
              )}

              <input
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={uploading}
              className="flex-1 rounded-lg bg-pink-500 hover:bg-pink-400 text-neutral-950 font-semibold py-2 text-sm"
            >
              {uploading ? 'Guardando...' : editingId ? 'Actualizar' : 'Publicar'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-neutral-700 px-3 py-2 text-sm"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>

        <div className="admin-panel admin-product-list">
          <div className="admin-list-heading">
            <div>
              <h2>Catálogo de productos</h2>
              <span>{filteredProducts.length} de {products.length} productos</span>
            </div>
            <label className="admin-list-search">
              <span className="sr-only">Buscar productos</span>
              <input
                type="search"
                placeholder="Buscar por nombre, categoría..."
                value={productSearch}
                onChange={(event) => setProductSearch(event.target.value)}
              />
            </label>
          </div>
          <div className="admin-product-results">
            {filteredProducts.length === 0 ? (
              <p className="admin-list-empty">
                {products.length ? 'No hay productos que coincidan con la búsqueda.' : 'Aún no hay productos publicados.'}
              </p>
            ) : filteredProducts.map((prod) => (
              <div
                key={prod.id}
                className="admin-product-row"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {prod.image_url && (
                    <img
                      src={prod.image_url}
                      alt={prod.name}
                      className="admin-product-thumb"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{prod.name}</p>
                    <p className="text-xs text-pink-300">
                      {getProductDiscount(prod) ? (
                        <>
                          <span className="line-through text-neutral-500">
                            ${getProductDiscount(prod).originalPrice.toFixed(2)}
                          </span>{' '}
                          <strong>${Number(prod.price || 0).toFixed(2)} USD</strong>
                          {' · '}{getProductDiscount(prod).percentage}% menos
                        </>
                      ) : (
                        <>${Number(prod.price || 0).toFixed(2)} USD · {formatCup(prod.price)}</>
                      )}
                    </p>
                    <p className="admin-product-carousel-label">
                      Stock:{' '}
                      {prod.stock_quantity === null || prod.stock_quantity === undefined
                        ? 'por confirmar'
                        : prod.stock_quantity}
                    </p>
                    {prod.variant_options?.trim() && (
                      <p className="admin-product-carousel-label">
                        Opciones: {prod.variant_options}
                        {prod.variant_stock && typeof prod.variant_stock === 'object' &&
                          ` · ${Object.entries(prod.variant_stock)
                            .map(([variant, quantity]) => `${variant}:${quantity}`)
                            .join(', ')}`}
                      </p>
                    )}
                    {prod.carousel_name?.trim() && (
                      <p className="admin-product-carousel-label">
                        Carrusel: {prod.carousel_name.trim()}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(prod)}
                    className="admin-secondary-button"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(prod.id)}
                    className="admin-danger-button"
                  >
                    Borrar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pedidos */}
      <section className="admin-panel admin-orders-panel">
        <div className="admin-list-heading">
          <div className="admin-panel__heading">
            <span className="admin-section-index">04</span>
            <div><h2>Pedidos recibidos</h2><p>Resumen de pedidos recientes guardados en la tienda.</p></div>
          </div>
          <span>
            {filteredOrders.length} de {orders.filter((order) => order.status !== 'archived').length} pedidos activos
          </span>
        </div>
        <div className="admin-order-filters">
          <label className="admin-list-search">
            <span className="sr-only">Buscar pedidos</span>
            <input
              type="search"
              placeholder="Buscar por cliente, número o detalle..."
              value={orderSearch}
              onChange={(event) => setOrderSearch(event.target.value)}
            />
          </label>
          <label className="admin-order-status-filter">
            <span>Estado</span>
            <select
              value={orderStatusFilter}
              onChange={(event) => setOrderStatusFilter(event.target.value)}
            >
              <option value="active">Todos los activos</option>
              <option value="all">Incluir archivados</option>
              <option value="pending">Pendientes</option>
              <option value="completed">Cumplidos</option>
              <option value="archived">Archivados</option>
            </select>
          </label>
        </div>
        {orderMessage && (
          <div className="admin-alert" role="status">
            {orderMessage}
          </div>
        )}
        {orders.length === 0 ? (
          <p className="text-xs text-neutral-400">Aún no hay pedidos registrados.</p>
        ) : filteredOrders.length === 0 ? (
          <p className="admin-list-empty">No hay pedidos que coincidan con esos filtros.</p>
        ) : (
          <div>
            {filteredOrders.map((order) => (
              <div
                key={order.id}
                className={`admin-order-row ${order.status === 'completed' ? 'is-completed' : ''}`}
              >
                <div className="admin-order-info">
                  <div className="admin-order-title">
                    <strong>Pedido #{order.id}</strong>
                    <span className="admin-order-type">
                      {getOrderTypeLabel(order.order_type)}
                    </span>
                    <span className={`admin-order-status ${order.status === 'completed' || order.status === 'archived' ? 'is-completed' : ''}`}>
                      {order.status === 'archived'
                        ? 'Archivado · cuenta en ventas'
                        : order.status === 'completed'
                          ? 'Cumplido'
                          : 'Pendiente'}
                    </span>
                  </div>
                  <p>{order.customer_name || 'Cliente sin nombre'}</p>
                  {getOrderSummary(order) && (
                    <span className="admin-order-summary">{getOrderSummary(order)}</span>
                  )}
                  <div className="admin-order-meta">
                    <strong>
                      {order.order_type === 'custom'
                        ? 'Por cotizar'
                        : order.total == null
                          ? 'Total no disponible'
                          : `${Number(order.total).toLocaleString('es-ES', {
                              minimumFractionDigits: order.currency === 'USD' ? 2 : 0,
                              maximumFractionDigits: 2,
                            })} ${order.currency || ''}`}
                    </strong>
                    <span>
                      {order.created_at
                        ? new Date(order.created_at).toLocaleString('es-ES')
                        : ''}
                    </span>
                  </div>
                  {order.order_type === 'custom' && (
                    <form
                      className="admin-order-tracking"
                      onSubmit={(event) => saveCustomOrderTracking(event, order)}
                    >
                      <div className="admin-order-tracking__heading">
                        <strong>Seguimiento del encargo</strong>
                        <span>
                          {order.tracking_status
                            ? getTrackingStageLabel(order.tracking_status)
                            : 'Aún no activado'}
                        </span>
                      </div>
                      <label>
                        Estado del envío
                        <select
                          value={
                            trackingDrafts[order.id]?.status ||
                            order.tracking_status ||
                            'request_received'
                          }
                          onChange={(event) =>
                            updateTrackingDraft(order.id, 'status', event.target.value)
                          }
                        >
                          {customOrderTrackingStages.map((stage) => (
                            <option key={stage.value} value={stage.value}>
                              {stage.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Nota para el cliente (opcional)
                        <textarea
                          rows={2}
                          maxLength={240}
                          placeholder="Ej. El paquete salió en el vuelo de hoy."
                          value={trackingDrafts[order.id]?.note || ''}
                          onChange={(event) =>
                            updateTrackingDraft(order.id, 'note', event.target.value)
                          }
                        />
                      </label>
                      <button
                        type="submit"
                        className="admin-primary-button"
                        disabled={savingTrackingOrderId === order.id}
                      >
                        {savingTrackingOrderId === order.id
                          ? 'Guardando...'
                          : order.tracking_code || trackingDrafts[order.id]?.code
                            ? 'Guardar actualización'
                            : 'Crear código y activar seguimiento'}
                      </button>
                      {order.tracking_code && (
                        <div className="admin-order-tracking__share">
                          <code>{order.tracking_code}</code>
                          <a
                            href={`/seguimiento?codigo=${encodeURIComponent(order.tracking_code)}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Abrir
                          </a>
                          <button
                            type="button"
                            className="admin-secondary-button"
                            onClick={() => copyTrackingLink(order)}
                          >
                            Copiar enlace
                          </button>
                        </div>
                      )}
                    </form>
                  )}
                </div>
                <div className="admin-order-actions">
                  {order.status === 'archived' ? (
                    <button
                      type="button"
                      onClick={() => restoreArchivedOrder(order)}
                      className="admin-secondary-button"
                    >
                      Restaurar
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => toggleOrderCompleted(order)}
                        className="admin-secondary-button"
                      >
                        {order.status === 'completed' ? 'Volver a pendiente' : 'Marcar cumplido'}
                      </button>
                      {order.status === 'completed' ? (
                        <button
                          type="button"
                          onClick={() => archiveCompletedOrder(order)}
                          className="admin-secondary-button"
                        >
                          Archivar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => deletePendingOrder(order)}
                          className="admin-danger-button"
                        >
                          Eliminar
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}