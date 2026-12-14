export default function CartDrawer({
  isOpen = false,
  onClose,
  cart = [],
  cartCount = 0,
  usdToCup = 350,
  priceCurrency = 'USD',
  onUpdateQty,
  customerName = '',
  onChangeCustomerName,
  deliveryAddress = '',
  onChangeDeliveryAddress,
  onSubmitOrder,
}) {
  if (!isOpen) return null;

  const totalUsd = cart.reduce(
    (acc, item) => acc + Number(item.price || 0) * Number(item.qty || 1),
    0
  );
  const totalCup = Math.round(totalUsd * Number(usdToCup || 0));

  function formatItemPair(unitUsd, qty) {
    const lineUsd = Number(unitUsd || 0) * Number(qty || 1);
    const lineCup = Math.round(lineUsd * Number(usdToCup || 0));
    const usdStr = `$${lineUsd.toFixed(2)} USD`;
    const cupStr = `${lineCup.toLocaleString('es-ES')} CUP`;
    return priceCurrency === 'USD' ? `${usdStr} · ${cupStr}` : `${cupStr} · ${usdStr}`;
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-zinc-950/80 backdrop-blur-[2px] flex justify-end"
    >
      <form
        onSubmit={onSubmitOrder}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-rose-50 h-full border-l border-rose-300 p-6 flex flex-col justify-between overflow-y-auto shadow-2xl"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-rose-200 pb-4">
            <h3 className="text-lg font-bold text-zinc-950">
              Tu carrito ({cartCount})
            </h3>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-rose-200 font-semibold text-xs cursor-pointer"
            >
              Cerrar
            </button>
          </div>

          {cart.length === 0 ? (
            <p className="text-sm text-zinc-600 py-10 text-center">
              Tu carrito está vacío. Toca un producto para añadirlo.
            </p>
          ) : (
            <div className="space-y-3">
              {cart.map((item) => (
                <div
                  key={`${item.id}-${item.selected_variant || ''}`}
                  className="flex items-center justify-between gap-2 bg-rose-100/90 p-3.5 rounded-2xl border border-rose-300 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-zinc-950 truncate">{item.name}</p>
                    {item.selected_variant && (
                      <p className="text-zinc-700 text-[11px] mt-0.5">
                        Opción: {item.selected_variant}
                      </p>
                    )}
                    <p className="text-zinc-700 font-medium mt-0.5">
                      {formatItemPair(item.price, item.qty)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item, -1)}
                      className="w-7 h-7 rounded-lg bg-zinc-950 text-rose-200 font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-6 text-center font-bold text-zinc-950">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item, 1)}
                      className="w-7 h-7 rounded-lg bg-zinc-950 text-rose-200 font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="space-y-3 pt-4 border-t border-rose-200 mt-6">
            <div className="bg-rose-100 border border-rose-300 rounded-2xl p-3.5 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-zinc-700">Total en USD:</span>
                <span className="font-bold text-zinc-950">${totalUsd.toFixed(2)} USD</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-700">Total en CUP:</span>
                <span className="font-bold text-zinc-950">
                  {totalCup.toLocaleString('es-ES')} CUP
                </span>
              </div>
            </div>

            <input
  type="text"
  placeholder="Tu nombre *"
  value={customerName}
  onChange={(e) => onChangeCustomerName(e.target.value)}
  className="w-full rounded-xl bg-rose-100/70 border border-rose-300 focus:border-zinc-950 focus:outline-none px-3.5 py-2.5 text-xs text-zinc-950 placeholder:text-zinc-500"
  required
/>
            <input
              type="text"
              placeholder="Dirección o punto de entrega"
              value={deliveryAddress}
              onChange={(e) => onChangeDeliveryAddress(e.target.value)}
              className="w-full rounded-xl bg-rose-100/60 border border-rose-300 focus:border-zinc-950 focus:outline-none px-3.5 py-2.5 text-xs text-zinc-950 placeholder:text-zinc-500"
            />

            <button
              type="submit"
              className="w-full rounded-xl bg-zinc-950 hover:bg-zinc-800 text-rose-200 font-bold py-3 text-sm transition cursor-pointer"
            >
              Pedir todo el carrito por WhatsApp
            </button>
          </div>
        )}
      </form>
    </div>
  );
}