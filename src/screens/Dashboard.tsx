// src/screens/Dashboard.tsx

import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Loader2, 
  Menu,
  ChevronDown,
  Calendar,
  ShoppingBag, 
  Users,
  TrendingUp,
  Plus, 
  Store,
  Share2,
  Edit3,
  Tag,
  Package,
  MessageSquare,
  ArrowRight,
  Clock,
  ExternalLink,
  TicketPercent,
  X
} from 'lucide-react';
import { useShopContext } from '../context/ShopContext';
import { useAuth } from '../context/AuthContext';
import { NotificationBell } from '../components/NotificationBell';
import { NotificationPromptBanner } from '../components/NotificationPromptBanner';
import { useDashboard } from '../hooks/useDashboard';
import { BottomNavBar } from '../components/dashboard/BottomNavBar';
import { ShopSetupChecklist } from '../components/dashboard/ShopSetupChecklist';
import { toast } from 'sonner';
import { Paywall } from './Paywall';
import { DashboardPlanCard } from '../components/plans/DashboardPlanCard';
import { subscriptionClient } from '../services/subscriptionClient';

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user, session, loading: authLoading, subscription } = useAuth();
  const { shop, loading: shopLoading, refreshShop } = useShopContext();
  const [dateFilter, setDateFilter] = useState('May 20 – May 26');
  const [chartFilter, setChartFilter] = useState('Last 7 days');
  const [menuOpen, setMenuOpen] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoRedeeming, setPromoRedeeming] = useState(false);
  const [showTemporaryPasswordBanner, setShowTemporaryPasswordBanner] = useState(false);

  useEffect(() => {
    if (!user?.id || user.user_metadata?.must_change_password !== true) {
      setShowTemporaryPasswordBanner(false);
      return;
    }
    const dismissed = localStorage.getItem('threadzw_temp_password_banner_dismissed_' + user.id);
    setShowTemporaryPasswordBanner(dismissed !== 'true');
  }, [user?.id, user?.user_metadata?.must_change_password]);

  // Force refresh shop record on mount to guarantee fresh Supabase state
  useEffect(() => {
    if (session && user) {
      refreshShop().catch(err => console.warn('Dashboard refreshShop note:', err));
    }
  }, [session, user]);

  const {
    productsCount,
    liveProductsCount,
    totalVisitors,
    lifetimeUniqueVisitors,
    visitorsChangePercent,
    whatsappClicks,
    lifetimeInterestEvents,
    whatsappClicksChangePercent,
    conversionRate,
    conversionRateChangePercent,
    topProducts: realTopProducts,
    recentActivity,
    dailyVisitsChart,
    loading: dashboardLoading
  } = useDashboard(shop?.id);

  useEffect(() => {
    if (!authLoading && !session) {
      navigate('/login');
    } else if (!authLoading && !shopLoading && session && !shop) {
      navigate('/signup');
    }
  }, [session, shop, authLoading, shopLoading, navigate]);

  useEffect(() => {
    if (user?.id && shop?.id && !shop.plan?.toLowerCase().includes('premium') && !shop.plan?.toLowerCase().includes('pro')) {
      const key = `threadzw_promo_prompt_seen_${user.id}`;
      if (!localStorage.getItem(key)) setPromoOpen(true);
    }
  }, [user?.id, shop?.id, shop?.plan]);

  const redeemDashboardPromo = async () => {
    if (!shop?.id || !promoCode.trim()) return;
    setPromoRedeeming(true);
    try {
      const result = await subscriptionClient.redeemPromoCode(shop.id, promoCode.trim().toUpperCase());
      localStorage.setItem(`threadzw_promo_prompt_seen_${user?.id}`, 'true');
      setPromoOpen(false);
      setPromoCode('');
      await refreshShop();
      toast.success(`Promo applied — ${result.trialDays} days of Pro are active.`);
    } catch (error: any) {
      toast.error(error?.message || 'Could not redeem promo code.');
    } finally {
      setPromoRedeeming(false);
    }
  };

  useEffect(() => {
    if (localStorage.getItem('threadzw_just_subscribed') === 'true') {
      localStorage.removeItem('threadzw_just_subscribed');
      toast.success('Premium access is active. Welcome to ThreadZW.');
    }
  }, []);

  const isShopPaidAndActive = useMemo(() => {
    if (!session || !user) return false;

    if (shop) {
      if (shop.payment_status === 'paid' && shop.payment_required === false) {
        return true;
      }
    }

    return false;
  }, [shop, session, user]);

  const handleCopyShopLink = async () => {
    if (!shop) return;
    try {
      const url = `${window.location.origin}/shop/${shop.slug ? shop.slug.trim() : shop.id.trim()}?page=home`;
      await navigator.clipboard.writeText(url);
      toast.success('Shop link copied to clipboard!');
    } catch (err) {
      toast.error('Could not copy shop link');
    }
  };

  const greetingText = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  // Real 7-day shop visits chart calculation (Hook must be called unconditionally)
  const maxVisitsScale = useMemo(() => {
    if (!dailyVisitsChart || dailyVisitsChart.length === 0) return 10;
    const maxVal = Math.max(...dailyVisitsChart.map(p => p.visits));
    return maxVal > 0 ? maxVal : 5;
  }, [dailyVisitsChart]);

  const visitPoints = useMemo(() => {
    if (!dailyVisitsChart || dailyVisitsChart.length === 0) {
      return [
        { day: 'Day 1', visits: 0, x: 10, y: 75 },
        { day: 'Day 2', visits: 0, x: 23.3, y: 75 },
        { day: 'Day 3', visits: 0, x: 36.6, y: 75 },
        { day: 'Day 4', visits: 0, x: 50, y: 75 },
        { day: 'Day 5', visits: 0, x: 63.3, y: 75 },
        { day: 'Day 6', visits: 0, x: 76.6, y: 75 },
        { day: 'Day 7', visits: 0, x: 90, y: 75 },
      ];
    }

    return dailyVisitsChart.map((pt, idx) => {
      const xPct = 10 + idx * 13.33;
      const ratio = Math.min(1, Math.max(0, pt.visits / maxVisitsScale));
      const yVal = 75 - ratio * 60;
      return {
        day: pt.day,
        visits: pt.visits,
        x: xPct,
        y: yVal
      };
    });
  }, [dailyVisitsChart, maxVisitsScale]);

  if (shopLoading || authLoading || dashboardLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] text-black flex flex-col items-center justify-center font-sans">
        <Loader2 className="animate-spin text-[#A1DF00] w-8 h-8" />
        <span className="text-xs text-zinc-400 mt-4 font-medium">Loading store dashboard...</span>
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center text-black p-8 space-y-6 text-center font-sans">
        <div className="w-16 h-16 rounded-2xl bg-[#CCFF00] flex items-center justify-center text-black shadow-sm">
          <ShoppingBag size={28} />
        </div>
        <div className="space-y-2 max-w-sm">
          <h3 className="text-2xl font-bold tracking-tight">No Shop Registered</h3>
          <p className="text-xs text-zinc-500 font-normal leading-relaxed">
            Initialize your storefront so customers can browse and send WhatsApp enquiries on ThreadZW.
          </p>
        </div>
        <button 
          onClick={() => navigate('/setup')} 
          className="px-8 py-3.5 bg-[#CCFF00] text-black font-bold text-xs uppercase tracking-wider rounded-xl hover:opacity-90 transition-all cursor-pointer shadow-sm"
        >
          Create Shop
        </button>
      </div>
    );
  }

  const userFirstName = user?.user_metadata?.first_name || user?.email?.split('@')[0] || 'Store Owner';

  const polylinePoints = visitPoints.map(p => `${p.x * 3.5},${p.y}`).join(' ');

  return (
    <div className="seller-dashboard-root min-h-screen pb-28">
      {promoOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-5">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F05A00]/10 text-[#F05A00]"><TicketPercent size={21} /></div>
              <button onClick={() => { localStorage.setItem(`threadzw_promo_prompt_seen_${user?.id}`, 'true'); setPromoOpen(false); }} className="rounded-xl p-2 text-zinc-400 hover:bg-zinc-100"><X size={18} /></button>
            </div>
            <h2 className="mt-5 text-2xl font-black tracking-tight">Got a ThreadZW promo code?</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-500">Enter your promo code to unlock the special Pro promotion. This is separate from the normal Free plan.</p>
            <input value={promoCode} onChange={e => setPromoCode(e.target.value.toUpperCase())} onKeyDown={e => { if (e.key === 'Enter') redeemDashboardPromo(); }} placeholder="ENTER PROMO CODE" maxLength={32} autoFocus className="mt-5 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3.5 text-sm font-black tracking-wider outline-none focus:border-[#F05A00]" />
            <button onClick={redeemDashboardPromo} disabled={promoRedeeming} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-zinc-950 py-3.5 text-sm font-black text-white disabled:opacity-60">
              {promoRedeeming ? <Loader2 size={17} className="animate-spin" /> : <TicketPercent size={17} />} Redeem Promo
            </button>
            <button onClick={() => { localStorage.setItem(`threadzw_promo_prompt_seen_${user?.id}`, 'true'); setPromoOpen(false); }} className="mt-3 w-full py-2 text-xs font-bold text-zinc-400">Maybe later</button>
          </div>
        </div>
      )}

      {/* Store identity header */}
      <header className="seller-dashboard-header"><div className="mx-auto flex max-w-4xl items-center justify-between px-5 pt-7 pb-9"><button onClick={() => setMenuOpen(true)} aria-label="Open navigation menu" className="seller-dashboard-icon-button"><Menu size={20} /></button><div className="min-w-0 flex-1 px-4 text-center"><p className="text-[11px] font-medium uppercase tracking-[0.16em] text-black/50">Your shop</p><h1 className="mt-1 truncate text-[25px] font-medium tracking-[-0.045em] text-[#111]">{shop?.name || shop?.shop_name || shop?.title || 'Your store'}</h1></div><div className="flex items-center gap-2"><NotificationBell /><button onClick={() => navigate('/settings')} aria-label="Open account settings" className="seller-dashboard-avatar">{(shop?.logo_url || shop?.image_url || user?.user_metadata?.avatar_url) ? <img src={shop?.logo_url || shop?.image_url || user?.user_metadata?.avatar_url} alt="" className="h-full w-full rounded-full object-cover" /> : <span>{userFirstName.substring(0, 2).toUpperCase()}</span>}</button></div></div></header>

      
      {showTemporaryPasswordBanner && (
        <div className="mx-auto -mt-3 mb-5 flex max-w-4xl items-center justify-between gap-3 px-5">
          <button type="button" onClick={() => navigate('/settings')} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-[#DCE9D6] bg-white px-4 py-3 text-left shadow-sm">
            <span className="min-w-0 flex-1 text-sm font-semibold text-[#111]">Change your temporary password</span>
            <ArrowRight size={17} className="shrink-0 text-[#5F8654]" />
          </button>
          <button type="button" aria-label="Dismiss password reminder" onClick={() => {
            if (user?.id) localStorage.setItem('threadzw_temp_password_banner_dismissed_' + user.id, 'true');
            setShowTemporaryPasswordBanner(false);
          }} className="rounded-full p-2 text-[#777] hover:bg-white">
            <X size={17} />
          </button>
        </div>
      )}

      {menuOpen && (
        <div className="fixed inset-0 z-[90]">
          <button type="button" aria-label="Close navigation menu" onClick={() => setMenuOpen(false)} className="absolute inset-0 h-full w-full bg-black/45 backdrop-blur-[2px]" />
          <aside className="absolute left-0 top-0 flex h-full w-[min(82vw,320px)] flex-col bg-white p-5 shadow-2xl animate-in slide-in-from-left duration-200">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-5">
              <div className="text-xl font-black tracking-tight">Thread<span className="text-[#96D100]">ZW</span><p className="mt-1 text-[10px] font-bold uppercase tracking-[.18em] text-zinc-400">Merchant menu</p></div>
              <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="rounded-xl bg-zinc-100 p-2 text-zinc-700 hover:bg-zinc-200"><X size={19} /></button>
            </div>
            <nav className="mt-6 space-y-2">
              <button type="button" onClick={() => { setMenuOpen(false); navigate('/customise-shop'); }} className="flex w-full items-center gap-3 rounded-2xl bg-[#CCFF00] px-4 py-4 text-left text-sm font-black text-black shadow-sm">
                <Store size={19} /><span className="flex-1">Customise Shop</span><ArrowRight size={16} />
              </button>
              <button type="button" onClick={() => { setMenuOpen(false); navigate('/settings'); }} className="flex w-full items-center gap-3 rounded-2xl px-4 py-4 text-left text-sm font-bold text-zinc-800 transition hover:bg-zinc-100">
                <Edit3 size={19} /><span className="flex-1">Settings</span><ArrowRight size={16} />
              </button>
            </nav>
            <div className="mt-auto rounded-2xl bg-zinc-50 p-4"><p className="text-xs font-bold text-zinc-800">Make your shop yours.</p><p className="mt-1 text-[11px] leading-relaxed text-zinc-500">Update your storefront cards and choose a design from Customise Shop.</p></div>
          </aside>
        </div>
      )}

      <main className="seller-dashboard-main mx-auto max-w-4xl px-4 pb-10">
        <div className="mb-5 flex items-end justify-between gap-3"><div><p className="text-[13px] font-medium text-[#8A8A8A]">{greetingText}</p><h2 className="mt-1 text-[28px] font-medium leading-tight tracking-[-0.045em] text-[#111]">{userFirstName}</h2><p className="mt-1 text-[13px] text-[#777]">Here’s what’s happening with your shop.</p></div><button onClick={() => navigate('/settings')} className="seller-dashboard-icon-button mb-1" aria-label="Open settings"><Edit3 size={18} /></button></div>
        <NotificationPromptBanner userId={user?.id} />
        <div className="mt-4"><ShopSetupChecklist shop={shop} productsCount={productsCount} isShopPaidAndActive={isShopPaidAndActive} /></div>
        <div className="mt-4"><DashboardPlanCard shop={shop} productsCount={productsCount} liveProductsCount={liveProductsCount} lifetimeUniqueVisitors={lifetimeUniqueVisitors} lifetimeInterestEvents={lifetimeInterestEvents} /></div>
        <section className="seller-dashboard-cta mt-5"><div className="relative z-10 max-w-[250px]"><p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/55">Grow your reach</p><h3 className="mt-2 text-[24px] font-semibold leading-[1.12] tracking-[-0.04em] text-white">Share your store</h3><p className="mt-2 text-[13px] leading-relaxed text-white/65">Put your shop in front of more customers across Zimbabwe.</p><button onClick={handleCopyShopLink} className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[13px] font-semibold text-[#111] normal-case tracking-normal">Get started <ArrowRight size={16} /></button></div><div className="seller-dashboard-cta-mark" aria-hidden="true"><Share2 size={34} strokeWidth={1.4} /></div></section>
        <section className="mt-6 grid grid-cols-2 gap-3"><div className="seller-dashboard-card p-[18px]"><div className="flex items-center justify-between"><p className="text-[13px] font-medium text-[#8A8A8A]">Unique visitors</p><span className="seller-dashboard-icon-tile"><Users size={17} /></span></div><p className="mt-4 text-[27px] font-semibold leading-none tracking-[-0.04em] text-[#111] tabular-nums">{totalVisitors.toLocaleString()}</p><p className="mt-2 text-[11px] text-[#8A8A8A]">Store visits</p></div><div className="seller-dashboard-card p-[18px]"><div className="flex items-center justify-between"><p className="text-[13px] font-medium text-[#8A8A8A]">Customer interests</p><span className="seller-dashboard-icon-tile"><MessageSquare size={17} /></span></div><p className="mt-4 text-[27px] font-semibold leading-none tracking-[-0.04em] text-[#111] tabular-nums">{whatsappClicks.toLocaleString()}</p><p className="mt-2 text-[11px] text-[#8A8A8A]">WhatsApp clicks</p></div></section>
        <section className="mt-6"><div className="mb-3 flex items-center justify-between"><div><h3 className="text-[16px] font-medium tracking-tight text-[#111]">Quick actions</h3><p className="mt-0.5 text-[12px] text-[#8A8A8A]">Manage your shop</p></div><button onClick={() => setMenuOpen(true)} aria-label="More quick actions" className="seller-dashboard-more">•••</button></div><div className="grid grid-cols-4 gap-2"><button onClick={() => navigate(shop?.page_type === 'vehicles' ? '/add-vehicle' : '/add-product')} className="seller-dashboard-quick-action"><span className="seller-dashboard-icon-tile"><Plus size={19} /></span><span>Add product</span></button><button onClick={handleCopyShopLink} className="seller-dashboard-quick-action"><span className="seller-dashboard-icon-tile"><Share2 size={19} /></span><span>Share link</span></button><button onClick={() => navigate('/inventory')} className="seller-dashboard-quick-action"><span className="seller-dashboard-icon-tile"><Package size={19} /></span><span>Inventory</span></button><button onClick={() => navigate('/analytics')} className="seller-dashboard-quick-action"><span className="seller-dashboard-icon-tile"><TrendingUp size={19} /></span><span>Analytics</span></button></div></section>
        {/* Real Shop Visits Overview Chart Card */}
        <div className="seller-dashboard-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-medium tracking-tight text-[#111]">Shop Visits Overview</h3>
              <p className="text-[11px] text-zinc-400 font-normal">Real storefront visitors over the past 7 days</p>
            </div>
            <button 
              onClick={() => setChartFilter(chartFilter === 'Last 7 days' ? 'Last 30 days' : 'Last 7 days')}
              className="flex items-center gap-1.5 bg-[#F7F7F7] border border-[#EEEEEE] rounded-full px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-2xs hover:border-zinc-300 transition-colors cursor-pointer"
            >
              <span>{chartFilter}</span>
              <ChevronDown size={13} className="text-zinc-400" />
            </button>
          </div>

          {/* SVG Line Chart */}
          <div className="pt-2 pb-1 relative">
            <div className="h-44 w-full flex items-end">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 350 85" preserveAspectRatio="none">
                {/* Horizontal Gridlines */}
                <line x1="0" y1="0" x2="350" y2="0" stroke="#F1F3F5" strokeWidth="1" />
                <line x1="0" y1="20" x2="350" y2="20" stroke="#F1F3F5" strokeWidth="1" />
                <line x1="0" y1="40" x2="350" y2="40" stroke="#F1F3F5" strokeWidth="1" />
                <line x1="0" y1="60" x2="350" y2="60" stroke="#F1F3F5" strokeWidth="1" />
                <line x1="0" y1="80" x2="350" y2="80" stroke="#F1F3F5" strokeWidth="1" strokeDasharray="2 2" />

                {/* Electric Lime Green Trend Line */}
                <polyline
                  fill="none"
                  stroke="#78A95B"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polylinePoints}
                />

                {/* Plot Data Dots */}
                {visitPoints.map((pt, i) => (
                  <circle
                    key={i}
                    cx={pt.x * 3.5}
                    cy={pt.y}
                    r="4"
                    fill="#78A95B"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                ))}
              </svg>
            </div>

            {/* Y Axis Labels */}
            <div className="absolute top-0 left-0 bottom-6 flex flex-col justify-between text-[10px] text-zinc-400 font-normal pointer-events-none">
              <span>{maxVisitsScale}</span>
              <span>{Math.round(maxVisitsScale * 0.75)}</span>
              <span>{Math.round(maxVisitsScale * 0.5)}</span>
              <span>{Math.round(maxVisitsScale * 0.25)}</span>
              <span>0</span>
            </div>

            {/* X Axis Date Labels */}
            <div className="flex justify-between items-center text-[10px] text-zinc-400 font-normal pt-3 px-1">
              {visitPoints.map((pt) => (
                <span key={pt.day}>{pt.day}</span>
              ))}
            </div>
          </div>
        </div>


        <section className="seller-dashboard-card mt-6 p-[18px]"><div className="mb-4 flex items-center justify-between"><div><h3 className="text-[16px] font-medium tracking-tight text-[#111]">{shop?.page_type === 'vehicles' ? 'Recent enquiries' : 'Recent customer activity'}</h3><p className="mt-0.5 text-[12px] text-[#8A8A8A]">The latest activity from your store</p></div><button onClick={() => navigate('/analytics')} className="seller-dashboard-more" aria-label="View all activity"><ArrowRight size={16} /></button></div><div className="space-y-2">{recentActivity && recentActivity.length > 0 ? recentActivity.slice(0, 4).map((act) => (<div key={act.id} className="flex items-center justify-between gap-3 rounded-[16px] px-2 py-3 transition-colors hover:bg-[#F7F8F6]"><div className="flex min-w-0 items-center gap-3"><span className="seller-dashboard-icon-tile shrink-0">{act.type === 'whatsapp' ? <MessageSquare size={17} /> : <Users size={17} />}</span><div className="min-w-0"><p className="truncate text-[13px] font-medium text-[#222]">{act.title}</p><p className="mt-1 text-[11px] text-[#8A8A8A]">{act.timeAgo}</p></div></div><span className="shrink-0 rounded-full bg-[#EEF5E9] px-3 py-1 text-[10px] font-medium text-[#5E8D46]">New</span></div>)) : <div className="py-7 text-center"><span className="seller-dashboard-icon-tile mx-auto"><MessageSquare size={19} /></span><p className="mt-3 text-[13px] font-medium text-[#333]">No recent activity yet</p><p className="mt-1 text-[12px] text-[#8A8A8A]">Share your store link to start reaching customers.</p></div>}</div></section>
        <section className="seller-dashboard-card mt-4 p-[18px]"><div className="mb-4 flex items-center justify-between"><div><h3 className="text-[16px] font-medium tracking-tight text-[#111]">{shop?.page_type === 'vehicles' ? 'Popular listings' : 'Top products'}</h3><p className="mt-0.5 text-[12px] text-[#8A8A8A]">What customers are viewing</p></div><button onClick={() => navigate('/inventory')} className="seller-dashboard-more" aria-label="View inventory"><ArrowRight size={16} /></button></div><div className="space-y-3">{realTopProducts && realTopProducts.length > 0 ? realTopProducts.slice(0, 4).map((prod) => (<div key={prod.id} className="flex items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-3">{prod.images && prod.images[0] ? <img src={prod.images[0]} alt={prod.name} className="h-12 w-12 shrink-0 rounded-[14px] bg-[#F1F1F1] object-cover" referrerPolicy="no-referrer" /> : <span className="seller-dashboard-icon-tile h-12 w-12 shrink-0"><Package size={19} /></span>}<div className="min-w-0"><p className="truncate text-[13px] font-medium text-[#222]">{prod.name}</p><p className="mt-1 text-[11px] text-[#8A8A8A]">{prod.whatsapp_clicks || 0} WhatsApp clicks</p></div></div><span className="shrink-0 text-[13px] font-semibold text-[#111]">${(prod.price || 0).toFixed(2)}</span></div>)) : <div className="py-6 text-center"><p className="text-[13px] text-[#777]">No products in your shop yet.</p><button onClick={() => navigate('/add-product')} className="mt-2 text-[12px] font-semibold text-[#5E8D46]">Add your first product <ArrowRight size={13} className="inline" /></button></div>}</div></section>
      </main>

      <BottomNavBar />
    </div>
  );
};

