import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, Heart, MapPin, MessageCircle, Minus, Plus, Shirt } from 'lucide-react';
import { getProductImage } from '../ui/ShopImage';
import { OrderBuilderModal, OrderSelection } from './OrderBuilderModal';
import { toast } from 'sonner';
import { trackPurchaseIntent, createMerchantNotification, trackProductView } from '../../lib/analytics';
import { StorefrontProductCard } from './StorefrontChrome';

interface StorefrontProductDetailProps {
  product: any;
  shop: any;
  allProducts: any[];
  wishlist: string[];
  onToggleWishlist: (productId: string) => void;
  onBack: () => void;
  onAddToCart: (product: any, size: string, color: string) => void;
  onNavigateToPage: (page: any, params?: any) => void;
}

const money = (value: any) => Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const StorefrontProductDetail: React.FC<StorefrontProductDetailProps> = ({ product, shop, allProducts, wishlist, onToggleWishlist, onBack, onAddToCart, onNavigateToPage }) => {
  const isFavorited = wishlist.includes(product.id);
  const [activeImage, setActiveImage] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [showOrderBuilder, setShowOrderBuilder] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<string | null>(null);
  const galleryRef = useRef<HTMLDivElement>(null);

  const images = useMemo(() => {
    let value = product?.images;
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) value = parsed;
      } catch { /* A plain storage path represents one image. */ }
    }
    const list = Array.isArray(value) ? value : value ? [value] : [];
    return (list.length ? list : product?.image_url ? [product.image_url] : []).map((_: any, index: number) => getProductImage(product, index)).filter(Boolean) as string[];
  }, [product]);

  const sizes = useMemo(() => Array.isArray(product?.sizes)
    ? product.sizes.map((item: any) => typeof item === 'string' ? item : item?.size || item?.size_label).filter(Boolean)
    : [], [product]);
  const colours = useMemo(() => {
    const value = product?.colours || product?.colors;
    return Array.isArray(value) ? value.map((item: any) => typeof item === 'string' ? item.trim() : '').filter(Boolean) : [];
  }, [product]);
  const baseSoldOut = product?.status === 'sold_out' || Number(product?.total_stock ?? product?.stock ?? 0) <= 0;
  const sizeAvailable = (size: string) => {
    const variants = Array.isArray(product?.size_stock) && product.size_stock.length ? product.size_stock : product?.sizes;
    const entry = Array.isArray(variants) ? variants.find((item: any) => (typeof item === 'string' ? item : item?.size || item?.size_label) === size) : null;
    return !baseSoldOut && (!entry || typeof entry !== 'object' || Number(entry.quantity ?? 0) > 0);
  };
  const soldOut = baseSoldOut || (sizes.length > 0 && !sizes.some((size: string) => sizeAvailable(size)));

  useEffect(() => {
    const first = sizes.find((size: string) => sizeAvailable(size)) || sizes[0] || '';
    setSelectedSize(first);
    setSelectedColor(colours[0] || '');
    setQuantity(1);
    setActiveImage(0);
    if (galleryRef.current) galleryRef.current.scrollTo({ left: 0 });
  }, [product, sizes, colours]);

  useEffect(() => {
    if (!shop?.id || !product?.id) return;
    console.log('TRACK START', { shopId: shop.id, eventType: 'product_view' });
    trackProductView(shop.id, product.id, product.name);
  }, [shop?.id, product?.id, product?.name]);

  const description = String(product?.description || '');
  const specificationStart = description.indexOf('--- SPECIFICATIONS ---');
  const productDescription = specificationStart >= 0 ? description.slice(0, specificationStart).trim() : description;
  const fitDetails = specificationStart >= 0 ? description.slice(specificationStart).replace('--- SPECIFICATIONS ---', '').trim() : '';
  const hasFitDetails = Boolean(fitDetails);
  const related = useMemo(() => {
    const sameCategory = allProducts.filter(item => item.id !== product.id && (item.category === product.category || (product.category_id && item.category_id === product.category_id)) && item.is_published !== false);
    const fallback = [...allProducts].filter(item => item.id !== product.id && item.is_published !== false).sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
    return (sameCategory.length ? sameCategory : fallback).slice(0, 4);
  }, [allProducts, product]);

  const addToBag = () => {
    if (soldOut || (selectedSize && !sizeAvailable(selectedSize))) return;
    for (let index = 0; index < quantity; index += 1) onAddToCart(product, selectedSize, selectedColor);
    toast.success(`${product.name} added to your bag`);
  };

  const handleConfirmWhatsAppOrder = async ({ color, size, quantity: orderQuantity }: OrderSelection) => {
    const customerId = localStorage.getItem('boutique_customer_id') || 'cust_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('boutique_customer_id', customerId);
    const orderRef = `#${shop?.name ? shop.name.substring(0, 3).toUpperCase() : 'TZW'}-${Math.floor(1000 + Math.random() * 9000)}`;
    const orderTotal = Number(product.price || 0) * orderQuantity;
    const rawPhone = shop?.whatsapp_number || shop?.whatsapp || shop?.phone || '';
    if (!rawPhone) {
      toast.error('WhatsApp ordering is not available for this shop.');
      return;
    }
    let clean = String(rawPhone).replace(/\D/g, '');
    if (clean.startsWith('0')) clean = '263' + clean.substring(1);
    else if (clean.length === 9 && /^(77|71|73|78)/.test(clean)) clean = '263' + clean;
    const textMsg = [
      `Hi *${shop.name}*, I want to order *${product.name}*.`, '',
      `Colour: ${color}`, `Size: ${size}`, `Quantity: ${orderQuantity}`,
      `Subtotal: $${orderTotal.toFixed(2)} USD`, '',
      `My session ID is ${customerId}. Reference: ${orderRef}.`
    ].join('\n');
    const opened = window.open(`https://wa.me/${clean}?text=${encodeURIComponent(textMsg)}`, '_blank', 'noopener,noreferrer');
    setShowOrderBuilder(false);
    if (!opened) toast.error('WhatsApp could not be opened. Please allow pop-ups and try again.');
    try {
      console.log('TRACK START', { shopId: shop?.id, eventType: 'whatsapp_click' });
      await trackPurchaseIntent(shop.id, product.id, product.name, orderTotal, 'whatsapp', size, color);
      await createMerchantNotification(shop.owner_id, 'new_whatsapp_intent', 'New WhatsApp Buyer Intent!', `Someone showed interest in "${product.name}" (${orderQuantity} × $${product.price}) and clicked Order on WhatsApp.`, { order_reference: orderRef, product_id: product.id, quantity: orderQuantity, total_price: orderTotal, size, color });
    } catch (error) {
      console.error('[OrderBuilder] Could not record WhatsApp intent:', error);
    }
  };

  const addressParts = [shop?.directions, shop?.location, shop?.address, shop?.landmark, shop?.suburb, shop?.area].filter(Boolean);
  const address = addressParts.length ? [...addressParts, shop?.city].filter(Boolean).join(', ') : '';
  const mapLink = address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : '';
  const hasWhatsApp = Boolean(shop?.whatsapp_number || shop?.whatsapp || shop?.phone);
  const dispatchNote = shop?.delivery_info || (shop?.city ? `Delivery and collection in ${shop.city}.${hasWhatsApp ? ' Order is confirmed on WhatsApp.' : ''}` : '');
  const accordion = (id: string, label: string, content: React.ReactNode) => <section className="tw-accordion">
    <button type="button" onClick={() => setOpenAccordion(openAccordion === id ? null : id)} aria-expanded={openAccordion === id}><span>▸ {label}</span><ChevronDown size={16}/></button>
    {openAccordion === id && <div className="tw-accordion-content">{content}</div>}
  </section>;

  return <div className="tw-product-detail-page">
    <div className="tw-product-back-row">
      <button type="button" onClick={onBack}><ArrowLeft size={16}/> BACK TO SHOP</button>
      <button type="button" onClick={() => onToggleWishlist(product.id)} aria-label={isFavorited ? 'Remove from saved items' : 'Save product'}><Heart size={18} fill={isFavorited ? 'currentColor' : 'none'}/></button>
    </div>
    <div className="tw-gallery-shell">
      {images.length > 0 ? <div ref={galleryRef} className={`tw-product-gallery ${images.length === 1 ? 'is-single' : ''}`} onScroll={event => {
        const element = event.currentTarget;
        const slideWidth = element.querySelector<HTMLElement>('.tw-gallery-slide')?.offsetWidth || element.clientWidth;
        setActiveImage(Math.min(images.length - 1, Math.round(element.scrollLeft / slideWidth)));
      }}>
        {images.map((url, index) => <div className="tw-gallery-slide" key={`${product.id}-image-${index}`}><img src={url} alt={`${product.name} image ${index + 1}`} loading={index === 0 ? 'eager' : 'lazy'} fetchPriority={index === 0 ? 'high' : 'auto'} decoding="async"/></div>)}
      </div> : <div className="tw-gallery-empty"><Shirt size={28}/></div>}
      {images.length > 1 && <span className="tw-gallery-counter">{activeImage + 1}/{images.length}</span>}
    </div>

    <div className="tw-product-detail-content">
      <div className="tw-product-intro"><span className="tw-eyebrow">{product.category || ''}</span><h1 className="tw-product-title">{product.name}</h1><p className="tw-product-detail-price">${money(product.price)} USD</p></div>
      {productDescription && <p className="tw-product-description">{productDescription}</p>}

      {sizes.length > 0 && <section className="tw-option-group"><div className="tw-option-heading"><span>SIZE</span><span>{sizes.length} OPTIONS</span></div><div className="tw-option-list">{sizes.map((size: string) => <button type="button" key={size} disabled={!sizeAvailable(size)} className={`tw-option-button ${selectedSize === size ? 'is-selected' : ''} ${!sizeAvailable(size) ? 'is-unavailable' : ''}`} onClick={() => setSelectedSize(size)}>{size}</button>)}</div></section>}
      {colours.length > 0 && <section className="tw-option-group"><div className="tw-option-heading"><span>COLOUR</span></div><div className="tw-option-list">{colours.map((color: string) => <button type="button" key={color} className={`tw-option-button ${selectedColor === color ? 'is-selected' : ''}`} onClick={() => setSelectedColor(color)}>{color}</button>)}</div></section>}
      {sizes.length > 0 && <div className="tw-availability-row"><span>FIT DETAILS BELOW</span><span>{soldOut ? 'SOLD OUT' : 'AVAILABLE'}</span></div>}

      <div className="tw-quantity-row"><span>QUANTITY</span><div className="tw-quantity-stepper"><button type="button" onClick={() => setQuantity(value => Math.max(1, value - 1))} aria-label="Decrease quantity"><Minus size={14}/></button><span>{quantity}</span><button type="button" onClick={() => setQuantity(value => value + 1)} aria-label="Increase quantity"><Plus size={14}/></button></div></div>
      <button type="button" className="tw-product-add-button" disabled={soldOut} onClick={addToBag}>{soldOut ? 'SOLD OUT' : `ADD TO BAG — $${money(Number(product.price || 0) * quantity)}`}</button>
      {(shop?.whatsapp_number || shop?.whatsapp || shop?.phone) && <button type="button" className="tw-product-whatsapp-link" disabled={soldOut} onClick={() => setShowOrderBuilder(true)}>ORDER DIRECTLY ON WHATSAPP</button>}
      {dispatchNote && <p className="tw-dispatch-note">{dispatchNote}</p>}

      {hasFitDetails && accordion('fit', 'SIZE & FIT', <p>{fitDetails}</p>)}
      {(address || shop?.delivery_info) && accordion('delivery', 'DELIVERY & COLLECTION', <div className="space-y-3"><p>{shop?.delivery_info || address}</p>{address && <p>{address}</p>}{mapLink && <a href={mapLink} target="_blank" rel="noreferrer">GET DIRECTIONS <MapPin size={14}/></a>}{shop?.hours && <p>{shop.hours}</p>}</div>)}
      {(shop?.whatsapp_number || shop?.whatsapp || shop?.phone) && accordion('help', 'NEED HELP?', <a className="tw-help-button" href={`https://wa.me/${String(shop.whatsapp_number || shop.whatsapp || shop.phone).replace(/\D/g, '')}`} target="_blank" rel="noreferrer"><MessageCircle size={16}/> CHAT ON WHATSAPP</a>)}
    </div>

    {related.length > 0 && <section className="tw-more-explore"><h2>MORE TO EXPLORE</h2><div className="tw-product-grid">{related.map(item => <StorefrontProductCard key={item.id} product={item} onOpen={() => onNavigateToPage('product', { productId: item.id })} onAddToCart={onAddToCart}/>)}</div></section>}

    <OrderBuilderModal isOpen={showOrderBuilder} product={product} shop={shop} coloursList={colours} sizesList={sizes} initialColor={selectedColor} initialSize={selectedSize} isSizeOutOfStock={(size: string) => !sizeAvailable(size)} onClose={() => setShowOrderBuilder(false)} onConfirm={handleConfirmWhatsAppOrder}/>
  </div>;
};
