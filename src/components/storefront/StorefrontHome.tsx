import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, ShoppingBag, ChevronLeft, ChevronRight, MapPin, MessageCircle, ArrowUpRight, Shirt } from 'lucide-react';
import { ShopLogo, resolveImageUrl, getProductImage } from '../ui/ShopImage';
import { trackWhatsAppClick, trackMapOpen } from '../../lib/analytics';

interface StorefrontHomeProps {
  shop: any; products: any[]; categories: any[]; wishlist: string[]; cartCount?: number;
  onToggleWishlist: (productId: string) => void;
  onNavigateToPage: (page: any, params?: any) => void;
  onAddToCartDirectly: (product: any) => void;
  onShareShop?: () => void;
}
const daysAgo = (value: string | undefined, days: number) => {
  if (!value) return false;
  const created = new Date(value).getTime();
  return Number.isFinite(created) && Date.now() - created <= days * 86400000 && created <= Date.now();
};
const money = (value: unknown) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '0';
};
const ProductCard: React.FC<{ product: any; shop: any; onOpen: () => void }> = ({ product, shop, onOpen }) => {
  const [imageFailed, setImageFailed] = useState(false);
  const imageSrc = getProductImage(product);
  useEffect(() => {
    if (import.meta.env.DEV) {
      console.log('[STOREFRONT PRODUCT IMAGE]', { productId: product.id, imageUrl: imageSrc });
    }
  }, [product.id, imageSrc]);
  const sizes = Array.isArray(product.sizes) ? product.sizes.map((size: any) => typeof size === 'string' ? size : size?.size || size?.size_label).filter(Boolean) : [];
  return <button type="button" onClick={onOpen} className="tw-product-card text-left" aria-label={`View ${product.name || 'product'}`}>
    <div className="tw-product-image relative aspect-square overflow-hidden">{imageSrc && !imageFailed ? <img src={imageSrc} alt={product.name || 'Product'} loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" onError={() => setImageFailed(true)} /> : <div className="tw-image-fallback flex h-full w-full items-center justify-center bg-zinc-100 text-zinc-400" aria-hidden="true"><Shirt size={22} strokeWidth={1.5} /></div>}{daysAgo(product.created_at, 14) && <span className="tw-new-badge pointer-events-none">NEW</span>}</div>
    <span className="tw-product-name">{product.name}</span><span className="tw-product-price">${money(product.price)} USD</span>
    {sizes.length > 0 && <div className="tw-size-row" aria-label="Available sizes">{sizes.slice(0, 6).map((size: string, index: number) => { const stockEntry = Array.isArray(product.size_stock) ? product.size_stock.find((entry: any) => (entry?.size || entry?.size_label) === size) : null; const outOfStock = stockEntry && Number(stockEntry.quantity) <= 0; return <span key={`${size}-${index}`} className={`tw-size-chip ${outOfStock ? 'is-out' : ''}`}>{size}</span>; })}</div>}
  </button>;
};
const ProductCarousel: React.FC<{ title: string; products: any[]; shop: any; onOpen: (id: string) => void }> = ({ title, products, shop, onOpen }) => {
  const trackRef = useRef<HTMLDivElement>(null); const [progress, setProgress] = useState(0);
  const updateProgress = () => { const el = trackRef.current; if (!el) return; const max = el.scrollWidth - el.clientWidth; setProgress(max > 0 ? el.scrollLeft / max : 1); };
  const move = (direction: number) => { const el = trackRef.current; if (el) el.scrollBy({ left: direction * Math.max(220, el.clientWidth * .72), behavior: 'smooth' }); };
  useEffect(() => { updateProgress(); window.addEventListener('resize', updateProgress); return () => window.removeEventListener('resize', updateProgress); }, [products.length]);
  if (!products.length) return null;
  return <section className="tw-collection"><div className="tw-section-heading"><h2>{title}</h2></div><div className="tw-carousel-wrap">
    <button type="button" className="tw-carousel-arrow tw-carousel-prev" onClick={() => move(-1)} aria-label={`Scroll ${title} left`}><ChevronLeft size={18}/></button>
    <div ref={trackRef} className="tw-carousel-track" onScroll={updateProgress}>{products.map(product => <div className="tw-carousel-item" key={product.id}><ProductCard product={product} shop={shop} onOpen={() => onOpen(product.id)}/></div>)}</div>
    <button type="button" className="tw-carousel-arrow tw-carousel-next" onClick={() => move(1)} aria-label={`Scroll ${title} right`}><ChevronRight size={18}/></button>
  </div><div className="tw-progress-track" aria-hidden="true"><span style={{ width: `${Math.max(8, progress * 100)}%` }}/></div></section>;
};

export const StorefrontHome: React.FC<StorefrontHomeProps> = ({ shop, products, categories, cartCount = 0, onNavigateToPage }) => {
  const [scrolled, setScrolled] = useState(false);
  const mainProducts = useMemo(() => products.filter(product => product.is_published !== false), [products]);
  const sortedProducts = useMemo(() => [...mainProducts].sort((a,b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()), [mainProducts]);
  const newIn = useMemo(() => { const recent = sortedProducts.filter(product => daysAgo(product.created_at,30)); return recent.length ? recent : sortedProducts.slice(0,10); }, [sortedProducts]);
  const smallCatalog = mainProducts.length < 8;
  const whatsapp = (shop.whatsapp_number || shop.whatsapp || '').toString().replace(/\D/g,'');
  const bio = shop.description || ''; const address = shop.location || shop.landmark || shop.suburb || shop.area || '';
  const mapUrl = address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([address, shop.city].filter(Boolean).join(', '))}` : ''; const hasDirections = Boolean(mapUrl || address);
  const heroImage = resolveImageUrl(shop.banner_url,'banner');
  useEffect(() => { const scroller=document.getElementById('storefront-main-scroll'); if(!scroller)return; const onScroll=()=>setScrolled(scroller.scrollTop>24); scroller.addEventListener('scroll',onScroll,{passive:true}); return()=>scroller.removeEventListener('scroll',onScroll); },[]);
  const openProduct=(id:string)=>onNavigateToPage('product',{productId:id});
  const chatUrl=whatsapp?`https://wa.me/${whatsapp}`:'';
  const chat=()=>{ if(whatsapp) void trackWhatsAppClick(shop.id); };
  const scrollToProducts=()=>document.getElementById('storefront-products')?.scrollIntoView({behavior:'smooth',block:'start'});
  return <div className="tw-storefront-home">
    <div className="tw-announcement">{shop.city && <><span>{shop.city}</span><span>·</span></>}<span>Order on WhatsApp</span>{hasDirections && <><span>·</span><span>Delivery & collection</span></>}</div>
    <header className={`tw-store-header ${scrolled?'is-scrolled':''}`}>
      <button type="button" className="tw-brand" onClick={()=>onNavigateToPage('home')} aria-label={shop.name}>{shop.logo_url?<ShopLogo shop={shop} size={34} className="tw-brand-logo"/>:<span className="tw-wordmark">{shop.name}</span>}</button>
      <div className="tw-header-actions"><button type="button" onClick={()=>onNavigateToPage('shop')} aria-label="Search products"><Search size={20}/></button><button type="button" onClick={()=>onNavigateToPage('cart')} aria-label="Open shopping bag"><ShoppingBag size={20}/>{cartCount>0&&<span className="tw-bag-count">{cartCount}</span>}</button></div>
    </header>
    <section className={`tw-hero ${heroImage?'has-image':'no-image'}`}>
      {heroImage && <img src={heroImage} alt="" className="tw-hero-image" fetchPriority="high" loading="eager" decoding="async" />}
      {!heroImage && (shop.logo_url || shop.avatar_url) && <div className="tw-hero-fallback"><ShopLogo shop={shop} size={76} className="tw-hero-logo"/></div>}
      <div className="tw-hero-copy"><p>{shop.city || shop.category || 'THREADZW COLLECTION'}</p><h1>{shop.name}</h1><button type="button" onClick={scrollToProducts} className="tw-pill tw-pill-white">Shop now <ArrowUpRight size={15}/></button></div>
    </section>
    <div id="storefront-products" className="tw-products-area">
      {mainProducts.length===0?<section className="tw-empty-state"><p className="tw-section-kicker">THE COLLECTION</p><h2>New drops coming soon</h2><p>There’s nothing in the shop just yet. Check back soon or chat with us.</p>{chatUrl&&<a className="tw-pill tw-pill-black" href={chatUrl} target="_blank" rel="noreferrer" onClick={chat}><MessageCircle size={17}/>Chat on WhatsApp</a>}</section>
      :smallCatalog?<section className="tw-collection tw-all-products"><div className="tw-section-heading"><h2>ALL PRODUCTS</h2></div><div className="tw-product-grid">{sortedProducts.map(product=><ProductCard key={product.id} product={product} shop={shop} onOpen={()=>openProduct(product.id)}/>)}</div></section>
      :<><ProductCarousel title="NEW IN" products={newIn} shop={shop} onOpen={openProduct}/>{categories.map(category=>{const name=typeof category==='string'?category:category.name;if(!name)return null;const matching=sortedProducts.filter(product=>(product.category||'').toLowerCase()===name.toLowerCase());return <ProductCarousel key={name} title={name} products={matching} shop={shop} onOpen={openProduct}/>;})}</>}
    </div>
    <section className="tw-shop-info"><p className="tw-section-kicker">THE BRAND</p><h2>{shop.name}</h2>{bio&&<p className="tw-shop-bio">{bio}</p>}<div className="tw-shop-details">{address&&<p><MapPin size={16}/>{address}</p>}{shop.city&&<p><MapPin size={16}/>{shop.city}</p>}{shop.delivery_info&&<p>{shop.delivery_info}</p>}</div>
      {mapUrl&&<a className="tw-pill tw-pill-white tw-info-button" href={mapUrl} target="_blank" rel="noreferrer" onClick={()=>void trackMapOpen(shop.id)}>Get directions <ArrowUpRight size={15}/></a>}
      {chatUrl&&<a className="tw-pill tw-pill-black tw-info-button" href={chatUrl} target="_blank" rel="noreferrer" onClick={chat}><MessageCircle size={17}/>Chat on WhatsApp</a>}
    </section>
    <footer className="tw-store-footer"><a href="/" className="tw-powered-link">Powered by ThreadZW</a><span>{shop.name} · {new Date().getFullYear()}</span></footer>
    {chatUrl&&<a className="tw-floating-whatsapp" href={chatUrl} target="_blank" rel="noreferrer" aria-label="Chat with the shop on WhatsApp" onClick={chat}><MessageCircle size={22}/></a>}
  </div>;
};
