export function getProductDiscount(product) {
  const currentPrice = Number(product?.price || 0);
  const originalPrice = Number(
    product?.compare_at_price ?? product?.original_price ?? 0
  );

  if (
    !Number.isFinite(currentPrice) ||
    !Number.isFinite(originalPrice) ||
    currentPrice <= 0 ||
    originalPrice <= currentPrice
  ) {
    return null;
  }

  return {
    currentPrice,
    originalPrice,
    percentage: Math.round(((originalPrice - currentPrice) / originalPrice) * 100),
  };
}
