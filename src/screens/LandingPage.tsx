import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, MessageCircle, Bell, Eye, ShoppingBag } from 'lucide-react';
import { trackLandingPageView } from '../lib/analytics';
import { PLANS_CONFIG } from '../config/plans';
import { StorefrontHome } from '../components/storefront/StorefrontHome';

interface LandingPageProps {
  onStartFree: () => void;
  onLoginSuccess: () => void;
}

const productImages = [
  'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=500&q=80',
  'https://images.unsplash.com/photo-1551488831-00ddcb6c6bd3?auto=format&fit=crop&w=500&q=80',
  'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=500&q=80',
  'https://images.unsplash.com/photo-1578681994506-b8f463449011?auto=format&fit=crop&w=500&q=80',
];

const sampleShop = {
  id: 'threadzw-demo-shop',
  name: 'Your Drip Shop',
  slug: 'your-drip-shop',
  description: 'Everyday pieces. Fresh drops.',
  category: 'Clothing',
  city: 'Your city',
  whatsapp_number: '263000000000',
  banner_url: null,
  logo_url: null,
  page_type: 'clothing',
};

const sampleProducts = [
  { id: 'demo-tee', name: 'Everyday Tee', price: 25, image_url: productImages[0], images: [productImages[0]], is_published: true, status: 'available', created_at: '2026-12-18T10:00:00Z', sizes: ['S', 'M', 'L'] },
  { id: 'demo-hoodie', name: 'Classic Hoodie', price: 42, image_url: productImages[1], images: [productImages[1]], is_published: true, status: 'available', created_at: '2026-12-17T10:00:00Z', sizes: ['S', 'M', 'L'] },
  { id: 'demo-set', name: 'Street Set', price: 38, image_url: productImages[2], images: [productImages[2]], is_published: true, status: 'available', created_at: '2026-12-16T10:00:00Z', sizes: ['S', 'M', 'L'] },
  { id: 'demo-cap', name: 'Daily Cap', price: 18, image_url: productImages[3], images: [productImages[3]], is_published: true, status: 'available', created_at: '2026-12-15T10:00:00Z', sizes: ['One size'] },
];

const faqs = [
  { question: 'Do I need a website or a card?', answer: 'No. Sign up, add your clothes and share your ThreadZW link. You can start for free without a bank card.' },
  { question: 'Do my customers need to sign up?', answer: 'No. Customers open your link, browse your clothes and send their order to you on WhatsApp.' },
  { question: 'Is ThreadZW a place where everyone sells together?', answer: 'No. You get your own shop link and your own space for your clothes. Customers order directly from you on WhatsApp.' },
  { question: 'How do I pay for Pro?', answer: 'You can pay with NardoPay, EcoCash or cash through WhatsApp. Plans are prepaid, with no automatic charges.' },
  { question: 'What happens if my plan ends?', answer: 'Your shop goes back to Free. Nothing is deleted. Products beyond 3 are hidden until you renew.' },
  { question: 'Does ThreadZW take a cut of my sales?', answer: 'No. Orders and payments happen between you and your buyer.' },
];

const money = (amount: number) => '$' + amount.toFixed(amount % 1 ? 2 : 0);

const ProductMock = () => (
  <div className="landing-product-mock">
    <div className="landing-mini-product"><span className="landing-mini-image landing-mini-image-one" /><span><b>Everyday tee</b><small>$25</small></span></div>
    <div className="landing-mini-product"><span className="landing-mini-image landing-mini-image-two" /><span><b>Classic hoodie</b><small>$42</small></span></div>
    <div className="landing-mini-product"><span className="landing-mini-image landing-mini-image-three" /><span><b>Street set</b><small>$38</small></span></div>
  </div>
);

const StickerArt = ({ type }: { type: string }) => {
  if (type === 'sneaker') return <svg viewBox="0 0 100 70" aria-hidden="true"><path d="M10 42c10-2 18-13 22-27l17 5c3 12 13 17 26 19 8 1 14 6 15 14H12c-7 0-8-8-2-11Z" fill="var(--accent)"/><path d="m33 25 18 7m-21-1 18 7m-21-1 17 7" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round"/><path d="M9 53h81" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round"/></svg>;
  if (type === 'cap') return <svg viewBox="0 0 100 70" aria-hidden="true"><path d="M20 43c0-19 12-31 30-31s30 12 30 31H20Z" fill="var(--accent-soft)" stroke="var(--ink)" strokeWidth="3"/><path d="M20 42c-12 0-17 5-15 12 19 7 47 7 70-2 7-3 11-6 9-10-20 6-43 6-64 0Z" fill="var(--accent)" stroke="var(--ink)" strokeWidth="3"/></svg>;
  if (type === 'hoodie') return <svg viewBox="0 0 100 90" aria-hidden="true"><path d="M30 17 43 8h14l13 9 17 13-10 17-9-6v38H32V41l-9 6-10-17 17-13Z" fill="var(--accent-soft)" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round"/><path d="M39 12c0 13 22 13 22 0M43 48v20m14-20v20" stroke="var(--ink)" strokeWidth="3" fill="none" strokeLinecap="round"/></svg>;
  if (type === 'tag') return <svg viewBox="0 0 100 80" aria-hidden="true"><path d="M10 13h48l31 27-31 27H10Z" fill="var(--accent-soft)" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round"/><circle cx="25" cy="40" r="5" fill="var(--card)" stroke="var(--ink)" strokeWidth="3"/><text x="58" y="46" textAnchor="middle" fontSize="20" fontWeight="800" fill="var(--ink)">$25</text></svg>;
  if (type === 'chat') return <svg viewBox="0 0 90 80" aria-hidden="true"><path d="M12 10h66v48H43L24 72V58h-12Z" fill="var(--accent)" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round"/><path d="M28 34h34M28 44h24" stroke="var(--card)" strokeWidth="5" strokeLinecap="round"/></svg>;
  if (type === 'drop') return <svg viewBox="0 0 110 60" aria-hidden="true"><rect x="4" y="5" width="102" height="50" rx="9" fill="var(--ink)"/><text x="55" y="37" textAnchor="middle" fontSize="17" fontWeight="900" letterSpacing="1" fill="var(--card)">NEW DROP</text></svg>;
  if (type === 'hanger') return <svg viewBox="0 0 100 80" aria-hidden="true"><path d="M50 14c-8 0-12 7-8 13l7 8-35 23c-5 3-3 9 3 9h66c6 0 8-6 3-9L51 35" fill="none" stroke="var(--accent)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/><path d="M50 14c-8 0-12 7-8 13" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round"/></svg>;
  return <svg viewBox="0 0 90 90" aria-hidden="true"><circle cx="45" cy="45" r="36" fill="var(--accent)" stroke="var(--ink)" strokeWidth="4"/><path d="m25 45 13 13 28-30" fill="none" stroke="var(--ink)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/><text x="45" y="82" textAnchor="middle" fontSize="9" fontWeight="900" fill="var(--ink)">SOLD</text></svg>;
};

const stickers = ['sneaker', 'cap', 'hoodie', 'tag', 'chat', 'drop', 'hanger', 'sold'];

export const LandingPage: React.FC<LandingPageProps> = ({ onStartFree }) => {
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const plans = PLANS_CONFIG.clothing;
  const freeLimit = plans.free.maxActiveListings as number;
  const freePhotos = plans.free.maxImagesPerListing;
  const proPhotos = plans.premium.maxImagesPerListing;
  const monthlyPrice = plans.premium.price;
  const yearlyPrice = plans.premium.yearlyPrice as number;
  const monthlyPerYear = monthlyPrice * 12;
  const savings = Math.round((1 - yearlyPrice / monthlyPerYear) * 100);
  const monthlyEquivalent = (yearlyPrice / 12).toFixed(2);

  useEffect(() => { trackLandingPageView(); }, []);

  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const phoneFrameRef = useRef<HTMLDivElement>(null);
  const [phoneScale, setPhoneScale] = useState(1);
  useEffect(() => {
    const frame = phoneFrameRef.current;
    if (!frame) return;
    const updateScale = () => setPhoneScale(Math.min(1, Math.max(0.1, (frame.clientWidth - 16) / 390)));
    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);
  const storeMock = useMemo(() => (
    <div className="landing-phone-screen" aria-hidden="true">
      <div className="landing-phone-scaled" style={{ width: 390 * phoneScale, height: 760 * phoneScale }}>
        <div className="landing-phone-canvas" style={{ transform: `scale(${phoneScale})` }}>
          <div className="landing-phone-status"><span>9:41</span><span className="landing-phone-status-icons"><i/><i/><b/></span></div>
          <StorefrontHome
            shop={sampleShop}
            products={sampleProducts}
            categories={[]}
            wishlist={[]}
            onToggleWishlist={() => undefined}
            onNavigateToPage={() => undefined}
            onAddToCart={() => undefined}
            onOpenMenu={() => undefined}
            onOpenSearch={() => undefined}
            onOpenBag={() => undefined}
          />
        </div>
      </div>
    </div>
  ), [phoneScale]);

  return (
    <div className="tw-landing">
      <header className="landing-nav">
        <a className="landing-logo" href="/" aria-label="ThreadZW home"><span>THREAD</span><b>ZW</b></a>
        <nav aria-label="Main navigation">
          <button onClick={() => goTo('how-it-works')}>How it works</button>
          <button onClick={() => goTo('features')}>Features</button>
          <button onClick={() => goTo('pricing')}>Pricing</button>
          <button onClick={() => goTo('faq')}>FAQ</button>
        </nav>
        <div className="landing-nav-actions">
          <button className="landing-login" onClick={() => navigate('/login')}>Log in</button>
          <button className="landing-button landing-button-dark landing-nav-cta" onClick={onStartFree}>Get started</button>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <p className="landing-eyebrow">Made for clothing sellers</p>
            <h1>Turn your followers into <span>customers.</span></h1>
            <p className="landing-subtitle">Get your own store link for your bio. Customers browse your clothes and order on WhatsApp.</p>
            <button className="landing-button landing-button-dark landing-hero-cta" onClick={onStartFree}>Create your free store <ArrowRight size={18}/></button>
            <span className="landing-free-note">Free to start. {freeLimit} products. No card needed.</span>
            <p className="landing-clarifier">Your store, your customers. ThreadZW isn't a marketplace. Orders go straight to your WhatsApp.</p>
          </div>

          <div className="landing-hero-stage">
            <div className="landing-phone" ref={phoneFrameRef}>
              <div className="landing-phone-island" />
              {storeMock}
              <div className="landing-phone-order"><MessageCircle size={14}/> Order on WhatsApp</div>
            </div>
            {stickers.map((type, index) => <div key={type} className={`landing-sticker landing-sticker-${type}`} aria-hidden="true"><StickerArt type={type}/></div>)}
          </div>
        </section>

        <section id="how-it-works" className="landing-section landing-how">
          <div className="landing-section-heading"><p className="landing-eyebrow">Three simple steps</p><h2>From your bio to a WhatsApp order.</h2></div>
          <div className="landing-steps">
            <article><span>01</span><h3>Sign up and add your clothes.</h3><p>It takes about 2 minutes.</p></article>
            <article><span>02</span><h3>Put your ThreadZW link in your bio.</h3><p>Share it on TikTok and Instagram.</p></article>
            <article><span>03</span><h3>Customers browse and order.</h3><p>Their order goes to your WhatsApp.</p></article>
          </div>
        </section>

        <section id="features" className="landing-section landing-features">
          <div className="landing-section-heading"><p className="landing-eyebrow">Made to keep it simple</p><h2>ThreadZW does more for you.</h2></div>
          <div className="landing-feature-grid">
            <article className="landing-feature-card landing-feature-store">
              <span className="landing-chip">YOUR STORE</span>
              <ProductMock/>
              <h3>Your own link,<br/><span>not a shared page.</span></h3>
            </article>
            <article className="landing-feature-card landing-feature-orders">
              <span className="landing-chip">ORDERS</span>
              <div className="landing-chat-mock"><div className="landing-chat-top"><MessageCircle size={15}/> WhatsApp order</div><p>Hi! I'd like to order:</p><b>Everyday Tee · Size M</b><strong>$25</strong><small>Sent from Your Drip Shop</small></div>
              <h3>Orders land on<br/><span>your WhatsApp.</span></h3>
            </article>
            <article className="landing-feature-card landing-feature-insights">
              <span className="landing-chip">INSIGHTS</span>
              <div className="landing-stat-mock"><div><Eye/><b>—</b><small>Store visits</small></div><div><MessageCircle/><b>—</b><small>WhatsApp taps</small></div></div>
              <h3>See who visits<br/><span>your store.</span></h3>
            </article>
            <article className="landing-feature-card landing-feature-alerts">
              <span className="landing-chip">ALERTS</span>
              <div className="landing-notification"><span><Bell size={17}/></span><div><b>New order enquiry</b><small>Someone wants the Everyday Tee.</small><em>Just now</em></div></div>
              <h3>Know the moment<br/><span>someone orders.</span></h3>
            </article>
          </div>
        </section>

        <section id="pricing" className="landing-section landing-pricing">
          <div className="landing-section-heading"><p className="landing-eyebrow">Clear and simple</p><h2>Start free. Grow when you're ready.</h2><p>Choose the plan that works for your shop.</p></div>
          <div className="landing-pricing-grid">
            <article className="landing-price-card">
              <p className="landing-price-name">Free</p><p className="landing-price-amount">$0 <small>/ always</small></p>
              <p className="landing-price-description">Everything you need to get started.</p>
              <ul><li><Check/>{freeLimit} products</li><li><Check/>{freePhotos} photos per product</li><li><Check/>WhatsApp ordering</li><li><Check/>Visit stats</li></ul>
              <button className="landing-button landing-button-outline" onClick={onStartFree}>Create your free store</button>
            </article>
            <article className="landing-price-card">
              <p className="landing-price-name">Pro · Monthly</p><p className="landing-price-amount">{money(monthlyPrice)} <small>/ month</small></p>
              <p className="landing-price-description">More room for every new drop.</p>
              <ul><li><Check/>Unlimited products</li><li><Check/>{proPhotos} photos per product</li><li><Check/>WhatsApp ordering</li><li><Check/>Visit stats</li></ul>
              <button className="landing-button landing-button-outline" onClick={onStartFree}>Choose monthly</button>
            </article>
            <article className="landing-price-card landing-price-featured">
              <span className="landing-best-value">Best value, save {savings}%</span>
              <p className="landing-price-name">Pro · Yearly</p><p className="landing-price-amount">{money(yearlyPrice)} <small>/ year</small></p>
              <p className="landing-price-description">{money(Number(monthlyEquivalent))} per month, billed yearly.</p>
              <ul><li><Check/>Unlimited products</li><li><Check/>{proPhotos} photos per product</li><li><Check/>WhatsApp ordering</li><li><Check/>Visit stats</li></ul>
              <button className="landing-button landing-button-dark" onClick={onStartFree}>Choose yearly <ArrowRight size={17}/></button>
            </article>
          </div>
          <p className="landing-payment-note">Pay with NardoPay, EcoCash or cash through WhatsApp. Plans are prepaid, with no automatic charges.</p>
        </section>

        <section id="faq" className="landing-section landing-faq">
          <div className="landing-section-heading"><p className="landing-eyebrow">Good to know</p><h2>Questions, answered.</h2></div>
          <div className="landing-faq-list">{faqs.map((faq, index) => <article key={faq.question} className={openFaq === index ? 'is-open' : ''}><button onClick={() => setOpenFaq(openFaq === index ? null : index)} aria-expanded={openFaq === index}><span>{faq.question}</span><ChevronDown size={19}/></button>{openFaq === index && <p>{faq.answer}</p>}</article>)}</div>
        </section>

        <section className="landing-final-cta"><p className="landing-eyebrow">Your next customer is one link away</p><h2>Ready to turn your followers into customers?</h2><button className="landing-button landing-button-light" onClick={onStartFree}>Create your free store <ArrowRight size={18}/></button></section>
        <section className="landing-as-used" hidden aria-hidden="true"><h2>As used by</h2></section>
      </main>

      <footer className="landing-footer"><a className="landing-logo" href="/" aria-label="ThreadZW home"><span>THREAD</span><b>ZW</b></a><a className="landing-footer-whatsapp" href="https://wa.me/263776223144?text=Hi%20ThreadZW%20Support%21" target="_blank" rel="noreferrer">Chat on WhatsApp</a><span>© 2026 ThreadZW</span></footer>
    </div>
  );
};
