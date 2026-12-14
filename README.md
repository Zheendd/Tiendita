# La Tiendita

Tienda en línea desarrollada con React, Vite y Supabase.

## Desarrollo

```sh
npm install
npm run dev
```

Configura `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en `.env` para conectar el catálogo, el panel administrativo y los pedidos.

## Promociones

Para activar descuentos, ejecuta el SQL de `supabase/migrations/20261214000000_add_compare_at_price.sql` en el editor SQL de Supabase. En el panel `/admin`, el precio actual es el precio de oferta y el campo opcional **Precio original** sirve como precio anterior. Si el precio original supera el actual, la tienda muestra ambos precios, calcula el porcentaje y publica el producto en **Promociones**.

## Búsqueda y categorías

Para guardar categorías propias en los productos, ejecuta `supabase/migrations/20261214010000_add_product_category.sql` en el editor SQL de Supabase. Después podrás asignar una categoría desde el panel `/admin`; la tienda construye automáticamente la lista de filtros a partir de las categorías disponibles. Los productos antiguos sin categoría aparecen bajo **Otros**. El buscador encuentra coincidencias en el nombre, la descripción y la categoría.

## Cuadrícula y carruseles de productos

Ejecuta `supabase/migrations/20261214060000_add_product_carousel.sql` en Supabase. En el formulario de cada producto del panel `/admin`, el campo opcional **Carrusel** permite elegir o escribir un nombre. Los productos con el mismo nombre aparecen juntos en ese carrusel; si se deja vacío, aparecen en la cuadrícula normal. Así se pueden crear tantos carruseles como se necesiten asignando productos a grupos con nombres distintos.

## Inventario y opciones de producto

Ejecuta `supabase/migrations/20261214070000_add_product_inventory_and_variants.sql` y `supabase/migrations/20261214080000_add_variant_stock.sql` en Supabase. En `/admin`, registra las **Unidades disponibles**, las **Tallas, números u opciones** separados por comas y el **Stock por opción** con formato `S:5, M:3, L:0`. Las opciones agotadas no se pueden elegir; las cantidades también aparecen en las tarjetas y el detalle. Las opciones seleccionadas se incluyen en el carrito y el mensaje de WhatsApp. El stock se muestra y controla la disponibilidad, pero no se descuenta automáticamente al realizar un pedido.

## Gestión de pedidos

Ejecuta `supabase/migrations/20261214020000_create_order_management.sql` para crear o completar la tabla `orders`. Si la tabla ya existía o el cliente no puede enviar pedidos por permisos, ejecuta también `supabase/migrations/20261214030000_fix_order_permissions.sql`. Si aparece un error de `orders_status_check`, ejecuta `supabase/migrations/20261214040000_fix_order_status_default.sql` para normalizar los estados y establecer `pending` como valor predeterminado. Si aparece un error de `customer_name` no nulo, ejecuta `supabase/migrations/20261214050000_make_order_customer_name_optional.sql`; el sitio también asigna **Cliente de WhatsApp** cuando el comprador no proporcionó su nombre. Los pedidos de carrito, producto individual, encargos y remesas se registran en tiempo real y aparecen en el panel `/admin`. Desde allí pueden marcarse como cumplidos o volver a pendientes. Los pedidos pendientes se pueden eliminar; los cumplidos se archivan y se pueden restaurar, conservándose en los totales de ventas e ingresos. Ejecuta `supabase/migrations/20261214100000_archive_completed_orders.sql` para habilitar el estado de archivado en Supabase.

## Seguimiento privado de encargos

Después de crear la tabla `orders` con las migraciones de gestión de pedidos, ejecuta `supabase/migrations/20261214090000_add_custom_order_tracking.sql` en el editor SQL de Supabase. En `/admin`, cada pedido de tipo **Encargo** tendrá un control para seleccionar la etapa y añadir una nota opcional. Al guardar por primera vez se crea un código privado aleatorio; copia y comparte el enlace individual con ese cliente. El cliente consulta el progreso en **Seguimiento** o desde el enlace. La consulta pública solo devuelve las etapas, fechas y notas del código indicado, sin nombre ni datos del pedido; la tabla de eventos no permite acceso directo a los roles `anon` ni `authenticated`.
