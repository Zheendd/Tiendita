export function getProductVariants(product) {
  return String(product?.variant_options || '')
    .split(/[,\n;]+/)
    .map((option) => option.trim())
    .filter(Boolean);
}

export function getVariantStock(product, variant) {
  const variants = getProductVariants(product);
  const variantStock = product?.variant_stock;
  const normalizedVariant = String(variant || '').trim().toLocaleLowerCase();

  if (variants.length > 0 && normalizedVariant) {
    if (variantStock && typeof variantStock === 'object' && !Array.isArray(variantStock)) {
      for (const [name, quantity] of Object.entries(variantStock)) {
        if (String(name).trim().toLocaleLowerCase() === normalizedVariant) {
          const numericQuantity = Number(quantity);
          return Number.isFinite(numericQuantity) ? Math.max(0, numericQuantity) : 0;
        }
      }
    }

    return null;
  }

  const generalStock = Number(product?.stock_quantity);
  return Number.isFinite(generalStock) ? Math.max(0, generalStock) : null;
}

export function parseVariantStockText(value, variants = []) {
  const stock = {};
  const errors = [];
  const normalizedVariantNames = new Map(
    variants.map((variant) => [
      String(variant).trim().toLocaleLowerCase(),
      String(variant).trim(),
    ])
  );

  String(value || '')
    .split(/[,\n;]+/)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .forEach((entry) => {
      const separatorIndex = entry.lastIndexOf(':');
      if (separatorIndex <= 0) {
        errors.push(`Formato inválido: "${entry}"`);
        return;
      }

      const writtenName = entry.slice(0, separatorIndex).trim();
      const quantityText = entry.slice(separatorIndex + 1).trim();
      const quantity = Number(quantityText);
      if (!quantityText || !Number.isInteger(quantity) || quantity < 0) {
        errors.push(`Cantidad inválida para "${writtenName}"`);
        return;
      }

      const normalizedName = writtenName.toLocaleLowerCase();
      const canonicalName = normalizedVariantNames.get(normalizedName);
      if (!canonicalName) {
        errors.push(`La opción "${writtenName}" no existe en la lista`);
        return;
      }

      stock[canonicalName] = quantity;
    });

  const missing = variants
    .map((variant) => String(variant).trim())
    .filter((canonicalName) =>
      !Object.prototype.hasOwnProperty.call(stock, canonicalName)
    );

  variants.forEach((variant) => {
    const canonicalName = String(variant).trim();
    if (!(canonicalName in stock)) stock[canonicalName] = 0;
  });

  return { stock, errors, missing };
}
