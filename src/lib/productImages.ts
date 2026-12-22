export interface ProductImageSource {
  images?: unknown;
  image_url?: string | null;
}

/** Normalise the product's JSONB images array, with the legacy image_url fallback. */
export function getProductImages(product: ProductImageSource | null | undefined): string[] {
  if (!product) return [];
  const raw = product.images;
  const values = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [];
  const images = values.filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
  if (images.length) return images;
  return product.image_url ? [product.image_url] : [];
}
