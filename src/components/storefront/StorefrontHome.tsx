import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, MessageCircle, ArrowUpRight } from 'lucide-react';
import { resolveImageUrl } from '../ui/ShopImage';
import { StorefrontAnnouncementBar, StorefrontHeader, StorefrontFooter, StorefrontProductCard } from './StorefrontChrome';
import { trackWhatsAppClick, trackMapOpen } from '../../lib/analytics';

interface StorefrontHomeProps {
  shop: any; products: any[]; categories: any[]; wishlist: string[]; cartCount?: number;
  onToggleWishlist: (productId: string) => void;
  onNavigateToPage: (page: any, params?: any) => void;
  onAddToCart: (product: any, size: string, color: string) => void;
  onOpenMenu: () => void;
  onOpenSearch: () => void;
  onOpenBag: () => void;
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
const ProductCarousel: React.FC<{ title: string; products: any[]; shop: any; onOpen: (id: string) => void; onAddToCart: (product: any, size: string, color: string) => void }> = ({ title, products, shop, onOpen, onAddToCart }) => {
  const trackRef = useRef<HTMLDivElement>(null); const [progress, setProgress] = useState(0);
  const updateProgress = () => { const el = trackRef.current; if (!el) return; const max = el.scrollWidth - el.clientWidth; setProgress(max > 0 ? el.scrollLeft / max : 1); };
  const move = (direction: number) => { const el = trackRef.current; if (el) el.scrollBy({ left: direction * Math.max(220, el.clientWidth * .72), behavior: 'smooth' }); };
  useEffect(() => { updateProgress(); window.addEventListener('resize', updateProgress); return () => window.removeEventListener('resize', updateProgress); }, [products.length]);
  if (!products.length) return null;
  return <section className="tw-collection"><div className="tw-section-heading"><h2>{title}</h2></div><div className="tw-carousel-wrap">
    <button type="button" className="tw-carousel-arrow tw-carousel-prev" onClick={() => move(-1)} aria-label={`Scroll ${title} left`}><ChevronLeft size={18}/></button>
    <div ref={trackRef} className="tw-carousel-track" onScroll={updateProgress}>{products.map(product => <div className="tw-carousel-item" key={product.id}><StorefrontProductCard product={product} onOpen={() => onOpen(product.id)} onAddToCart={onAddToCart}/></div>)}</div>
    <button type="button" className="tw-carousel-arrow tw-carousel-next" onClick={() => move(1)} aria-label={`Scroll ${title} right`}><ChevronRight size={18}/></button>
  </div><div className="tw-progress-track" aria-hidden="true"><span style={{ width: `${Math.max(8, progress * 100)}%` }}/></div></section>;
};

export const StorefrontHome: React.FC<StorefrontHomeProps> = ({ shop, products, categories, cartCount = 0, onNavigateToPage, onAddToCart, onOpenMenu, onOpenSearch, onOpenBag }) => {
  const [scrolled, setScrolled] = useState(false);
  const mainProducts = useMemo(() => products.filter(product => product.is_published !== false), [products]);
  const sortedProducts = useMemo(() => [...mainProducts].sort((a,b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()), [mainProducts]);
  const newIn = useMemo(() => { const recent = sortedProducts.filter(product => daysAgo(product.created_at,30)); return recent.length ? recent : sortedProducts.slice(0,10); }, [sortedProducts]);
  const smallCatalog = mainProducts.length < 8;
  const featuredProducts = smallCatalog ? sortedProducts.slice(0,4) : newIn.slice(0,4);
  const heroNameLength = String(shop.name || '').trim().length;
  const heroNameClass = heroNameLength > 28 ? 'is-extra-long' : heroNameLength > 18 ? 'is-long' : '';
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
    <StorefrontAnnouncementBar shop={shop}/>
    <StorefrontHeader shop={shop} cartCount={cartCount} onOpenMenu={onOpenMenu} onOpenSearch={onOpenSearch} onOpenBag={onOpenBag} isHome isScrolled={scrolled}/>
    <section className={`tw-hero ${heroImage?'has-image':'no-image'}`}>
      {heroImage && <img src={heroImage} alt="" className="tw-hero-image" fetchPriority="high" loading="eager" decoding="async" />}
      <div className="tw-hero-copy"><p className="tw-hero-location">{shop.city || shop.category || 'THREADZW COLLECTION'}</p><h1 className={heroNameClass}>{shop.name}</h1><button type="button" onClick={scrollToProducts} className="tw-hero-shop-button">SHOP NOW</button></div>
    </section>
    <div id="storefront-products" className="tw-products-area">
      {mainProducts.length===0?<section className="tw-empty-state"><p className="tw-section-kicker">THE COLLECTION</p><h2>New drops coming soon</h2><p>There’s nothing in the shop just yet. Check back soon or chat with us.</p>{chatUrl&&<a className="tw-pill tw-pill-black" href={chatUrl} target="_blank" rel="noreferrer" onClick={chat}><MessageCircle size={17}/>Chat on WhatsApp</a>}</section>
      :<><section className="tw-collection tw-home-featured"><div className="tw-home-section-heading"><h2>{smallCatalog?'ALL PRODUCTS':'NEW IN'}</h2><button type="button" onClick={()=>onNavigateToPage('shop')}>VIEW ALL</button></div><div className="tw-product-grid tw-home-featured-grid">{featuredProducts.map(product=><StorefrontProductCard key={product.id} product={product} onOpen={()=>openProduct(product.id)} onAddToCart={onAddToCart}/>)}</div></section>{!smallCatalog&&categories.map(category=>{const name=typeof category==='string'?category:category.name;if(!name)return null;const matching=sortedProducts.filter(product=>(product.category||'').toLowerCase()===name.toLowerCase());return <ProductCarousel key={name} title={name} products={matching} shop={shop} onOpen={openProduct} onAddToCart={onAddToCart}/>;})}</>}
    </div>
    <section className="tw-shop-info"><p className="tw-section-kicker">THE BRAND</p><h2>{shop.name}</h2>{bio&&<p className="tw-shop-bio">{bio}</p>}<div className="tw-shop-details">{address&&<p><MapPin size={16}/>{address}</p>}{shop.city&&<p><MapPin size={16}/>{shop.city}</p>}{shop.delivery_info&&<p>{shop.delivery_info}</p>}</div>
      {mapUrl&&<a className="tw-pill tw-pill-white tw-info-button" href={mapUrl} target="_blank" rel="noreferrer" onClick={()=>void trackMapOpen(shop.id)}>Get directions <ArrowUpRight size={15}/></a>}
      {chatUrl&&<a className="tw-pill tw-pill-black tw-info-button" href={chatUrl} target="_blank" rel="noreferrer" onClick={chat}><MessageCircle size={17}/>Chat on WhatsApp</a>}
    </section>
    <StorefrontFooter shop={shop} categories={categories} onNavigate={onNavigateToPage}/>
    {chatUrl&&<a className="tw-floating-whatsapp" href={chatUrl} target="_blank" rel="noreferrer" aria-label="Chat with the shop on WhatsApp" onClick={chat}><MessageCircle size={22}/></a>}
  </div>;
};
