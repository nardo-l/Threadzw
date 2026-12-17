import React, { useEffect, useMemo, useState } from 'react';
import { Menu, X, Search, ShoppingBag, Shirt, Plus, Minus, Trash2, ArrowUpRight } from 'lucide-react';
import { ShopLogo, getProductImage } from '../ui/ShopImage';
import { CartItem } from './types';
import { buildCartWhatsAppUrl } from '../../utils/storefrontOrders';

const cleanPhone = (shop: any) => (shop?.whatsapp_number || shop?.whatsapp || shop?.phone || '').toString().replace(/\D/g, '');
const shopAddress = (shop: any) => {
  const addressParts = [shop?.directions, shop?.location, shop?.address, shop?.landmark, shop?.suburb, shop?.area].filter(Boolean);
  return addressParts.length ? [...addressParts, shop?.city].filter(Boolean).join(', ') : '';
};
const mapUrl = (shop: any) => {
  const address = shopAddress(shop);
  return address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : '';
};
const recentProduct = (product: any) => {
  if (!product?.created_at) return false;
  const created = new Date(product.created_at).getTime();
  return Number.isFinite(created) && created <= Date.now() && Date.now() - created <= 14 * 86400000;
};
const money = (value: any) => Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const StorefrontAnnouncementBar: React.FC<{ shop: any }> = ({ shop }) => {
  const items = [
    shop?.city ? shop.city.toUpperCase() : '',
    cleanPhone(shop) ? 'ORDER ON WHATSAPP' : '',
    shop?.directions || shop?.location || shop?.address ? 'DELIVERY & COLLECTION' : ''
  ].filter(Boolean);
  if (!items.length) return null;
  const text = items.join('   ✦   ');
  return <div className="tw-announcement-bar" aria-label={items.join(', ')}>
    <div className="tw-announcement-track"><span>{text}   ✦   {text}   ✦   </span><span aria-hidden="true">{text}   ✦   {text}   ✦   </span></div>
  </div>;
};

interface StorefrontHeaderProps {
  shop: any;
  cartCount: number;
  onOpenMenu: () => void;
  onOpenSearch: () => void;
  onOpenBag: () => void;
  onNavigateHome?: () => void;
  isHome?: boolean;
  isScrolled?: boolean;
}
export const StorefrontHeader: React.FC<StorefrontHeaderProps> = ({ shop, cartCount, onOpenMenu, onOpenSearch, onOpenBag, onNavigateHome, isHome = false, isScrolled = false }) => (
  <header className={`tw-shared-header ${isHome ? 'is-home' : ''} ${isScrolled ? 'is-scrolled' : ''}`}>
    <button type="button" className="tw-header-icon" onClick={onOpenMenu} aria-label="Open menu"><Menu size={22}/></button>
    <button type="button" className="tw-header-wordmark" onClick={() => isHome ? window.scrollTo({ top: 0, behavior: 'smooth' }) : onNavigateHome?.()} aria-label={shop?.name || 'Shop home'}>
      {shop?.logo_url || shop?.avatar_url ? <ShopLogo shop={shop} size={34} className="tw-header-logo"/> : <span>{shop?.name}</span>}
    </button>
    <div className="tw-header-right">
      <button type="button" className="tw-header-icon" onClick={onOpenSearch} aria-label="Search products"><Search size={20}/></button>
      <button type="button" className="tw-header-icon tw-header-bag" onClick={onOpenBag} aria-label={`Open bag, ${cartCount} items`}><ShoppingBag size={20}/>{cartCount > 0 && <span className="tw-bag-count">{cartCount}</span>}</button>
    </div>
  </header>
);

interface StorefrontFooterProps {
  shop: any;
  categories: any[];
  onNavigate: (page: any, params?: any) => void;
}
export const StorefrontFooter: React.FC<StorefrontFooterProps> = ({ shop, categories, onNavigate }) => {
  const whatsapp = cleanPhone(shop);
  const directions = mapUrl(shop);
  const instagram = shop?.instagram_handle ? (String(shop.instagram_handle).startsWith('http') ? shop.instagram_handle : `https://instagram.com/${String(shop.instagram_handle).replace(/^@/, '')}`) : '';
  const categoryNames = (categories || []).map((category: any) => typeof category === 'string' ? category : category?.name).filter(Boolean);
  return <footer className="tw-shared-footer">
    <div className="tw-footer-brand">{shop?.name}</div>
    <div className="tw-footer-columns">
      <section><h3>EXPLORE</h3><button onClick={() => onNavigate('shop')}>Shop all</button><button onClick={() => onNavigate('shop', { sort: 'newest' })}>New in</button>{categoryNames.map((name: string) => <button key={name} onClick={() => onNavigate('shop', { category: name })}>{name}</button>)}{(shop?.bio || shop?.description) && <button onClick={() => onNavigate('about')}>About</button>}</section>
      {(whatsapp || directions || shop?.delivery_info) && <section><h3>SUPPORT</h3>{whatsapp && <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">Chat on WhatsApp</a>}{directions && <a href={directions} target="_blank" rel="noreferrer">Get directions</a>}{shop?.delivery_info && <span>{shop.delivery_info}</span>}{(shop?.directions || shop?.location || shop?.address) && <span>Delivery & collection</span>}</section>}
      {instagram && <section><h3>UPDATES</h3><a href={instagram} target="_blank" rel="noreferrer">Instagram <ArrowUpRight size={13}/></a></section>}
    </div>
    <div className="tw-footer-bottom"><span>© 2026 {shop?.name}</span><a href="/">POWERED BY THREADZW</a></div>
  </footer>;
};

interface StorefrontMenuProps {
  open: boolean;
  shop: any;
  categories: any[];
  onClose: () => void;
  onNavigate: (page: any, params?: any) => void;
}
export const StorefrontMenu: React.FC<StorefrontMenuProps> = ({ open, shop, categories, onClose, onNavigate }) => {
  const whatsapp = cleanPhone(shop);
  const links = (categories || []).map((category: any) => typeof category === 'string' ? category : category?.name).filter(Boolean);
  return open ? <div className="tw-overlay-root">
    <button className="tw-overlay-backdrop" aria-label="Close menu" onClick={onClose}/>
    <aside className="tw-menu-panel" role="dialog" aria-modal="true" aria-label="Shop menu">
      <div className="tw-menu-heading"><span>{shop?.name}</span><button className="tw-square-icon" onClick={onClose} aria-label="Close menu"><X size={20}/></button></div>
      <nav className="tw-menu-links">
        <button onClick={() => onNavigate('shop')}>Shop all</button>
        <button onClick={() => onNavigate('shop', { sort: 'newest' })}>New in</button>
        {links.map((name: string) => <button key={name} onClick={() => onNavigate('shop', { category: name })}>{name}</button>)}
        {(shop?.bio || shop?.description) && <button onClick={() => onNavigate('about')}>About</button>}
        {whatsapp && <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">Contact on WhatsApp <ArrowUpRight size={15}/></a>}
      </nav>
    </aside>
  </div> : null;
};

interface StorefrontProductCardProps {
  product: any;
  onOpen: () => void;
  onAddToCart: (product: any, size: string, color: string) => void;
}
export const StorefrontProductCard: React.FC<StorefrontProductCardProps> = ({ product, onOpen, onAddToCart }) => {
  const sizes = Array.isArray(product?.sizes) ? product.sizes.map((item: any) => typeof item === 'string' ? item : item?.size || item?.size_label).filter(Boolean) : [];
  const colors = Array.isArray(product?.colours || product?.colors) ? (product.colours || product.colors).map((item: any) => typeof item === 'string' ? item : '').filter(Boolean) : [];
  const sizeIsAvailable = (size: string) => {
    const stock = Array.isArray(product?.size_stock) ? product.size_stock.find((entry: any) => (entry?.size || entry?.size_label) === size) : null;
    return !stock || Number(stock.quantity) > 0;
  };
  const firstAvailable = sizes.find((size: string) => sizeIsAvailable(size));
  const [selectedSize, setSelectedSize] = useState(sizes.length === 1 ? (firstAvailable || sizes[0] || '') : '');
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = getProductImage(product);
  useEffect(() => {
    if (import.meta.env.DEV) {
      console.log('[STOREFRONT PRODUCT IMAGE]', { productId: product?.id, imageUrl });
    }
  }, [product?.id, imageUrl]);
  const soldOut = product?.status === 'sold_out' || (product?.total_stock !== undefined && Number(product.total_stock) <= 0) || (sizes.length > 0 && !firstAvailable);
  const selectedSizeUnavailable = Boolean(selectedSize && !sizeIsAvailable(selectedSize));
  return <article className="tw-product-card">
    <button type="button" className="tw-card-image-button" onClick={onOpen} aria-label={`View ${product?.name || 'product'}`}>
      <div className="tw-card-image relative aspect-square overflow-hidden">
        {imageUrl && !imageFailed ? <img src={imageUrl} alt={product?.name || 'Product'} loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" onError={() => setImageFailed(true)}/> : <div className="tw-card-image-fallback"><Shirt size={22} strokeWidth={1.5}/></div>}
        {recentProduct(product) && <span className="tw-new-badge">NEW</span>}
      </div>
    </button>
    <button type="button" className="tw-card-name" onClick={onOpen}>{product?.name}</button>
    <span className="tw-card-price">${money(product?.price)}</span>
    <div className="tw-card-actions">
      {sizes.length > 0 ? <select aria-label={`Select size for ${product?.name}`} value={selectedSize} onChange={event => setSelectedSize(event.target.value)} disabled={soldOut}>
        {sizes.length > 1 && <option value="" disabled>SELECT SIZE</option>}
        {sizes.map((size: string, index: number) => <option key={`${size}-${index}`} value={size} disabled={!sizeIsAvailable(size)}>{size}</option>)}
      </select> : null}
      <button type="button" disabled={soldOut || selectedSizeUnavailable || (sizes.length > 1 && !selectedSize)} onClick={() => onAddToCart(product, selectedSize, colors[0] || '')}>{soldOut || selectedSizeUnavailable ? 'SOLD OUT' : sizes.length ? 'ADD' : 'ADD TO BAG'}</button>
    </div>
  </article>;
};

interface StorefrontSearchOverlayProps {
  open: boolean;
  products: any[];
  onClose: () => void;
  onOpenProduct: (id: string) => void;
  onAddToCart: (product: any, size: string, color: string) => void;
}
export const StorefrontSearchOverlay: React.FC<StorefrontSearchOverlayProps> = ({ open, products, onClose, onOpenProduct, onAddToCart }) => {
  const [query, setQuery] = useState('');
  const results = useMemo(() => {
    const value = query.trim().toLowerCase();
    return (products || []).filter(product => product.is_published !== false && (!value || [product.name, product.category, product.description].some(field => String(field || '').toLowerCase().includes(value))));
  }, [products, query]);
  if (!open) return null;
  return <div className="tw-search-screen">
    <div className="tw-search-header"><input autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder="SEARCH PRODUCTS" aria-label="Search products"/><button className="tw-square-icon" onClick={onClose} aria-label="Close search"><X size={20}/></button></div>
    <p className="tw-search-count">{results.length} RESULTS</p>
    <div className="tw-product-grid">{results.map(product => <StorefrontProductCard key={product.id} product={product} onOpen={() => { onOpenProduct(product.id); onClose(); }} onAddToCart={onAddToCart}/>)}</div>
  </div>;
};

interface StorefrontBagDrawerProps {
  open: boolean;
  shop: any;
  cart: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onShopAll: () => void;
}
export const StorefrontBagDrawer: React.FC<StorefrontBagDrawerProps> = ({ open, shop, cart, onClose, onUpdateQuantity, onRemoveItem, onShopAll }) => {
  if (!open) return null;
  const total = cart.reduce((sum, item) => sum + Number(item.product?.price || 0) * item.quantity, 0);
  return <div className="tw-overlay-root tw-bag-root">
    <button className="tw-overlay-backdrop" aria-label="Close bag" onClick={onClose}/>
    <aside className="tw-bag-panel" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <div className="tw-bag-heading"><h2>BAG ({cart.reduce((sum, item) => sum + item.quantity, 0)})</h2><button className="tw-square-icon" onClick={onClose} aria-label="Close bag"><X size={20}/></button></div>
      {cart.length === 0 ? <div className="tw-bag-empty"><ShoppingBag size={30}/><p>Your bag is empty</p><button onClick={onShopAll}>SHOP ALL</button></div> : <>
        <div className="tw-bag-items">{cart.map(item => {
          const image = getProductImage(item.product);
          return <div className="tw-bag-item" key={item.id}>
            <div className="tw-bag-thumb">{image ? <img src={image} alt="" loading="lazy"/> : <Shirt size={18}/>}</div>
            <div className="tw-bag-item-info"><strong>{item.product.name}</strong>{(item.size || item.color) && <span>{[item.size, item.color].filter(Boolean).join(' / ')}</span>}<span>${money(item.product.price)}</span><div className="tw-bag-qty"><button onClick={() => onUpdateQuantity(item.id, -1)} aria-label="Decrease quantity"><Minus size={13}/></button><span>{item.quantity}</span><button onClick={() => onUpdateQuantity(item.id, 1)} aria-label="Increase quantity"><Plus size={13}/></button></div></div>
            <button className="tw-remove-link" onClick={() => onRemoveItem(item.id)}>REMOVE <Trash2 size={12}/></button>
          </div>;
        })}</div>
        <div className="tw-bag-summary"><span>SUBTOTAL</span><strong>${money(total)} USD</strong></div>
        {(shop?.whatsapp_number || shop?.whatsapp || shop?.phone) && <button className="tw-bag-order" onClick={() => window.open(buildCartWhatsAppUrl(shop, cart), '_blank', 'noopener,noreferrer')}>ORDER ON WHATSAPP</button>}
      </>}
    </aside>
  </div>;
};
