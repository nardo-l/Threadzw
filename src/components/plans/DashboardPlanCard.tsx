import React, { useEffect, useState } from 'react';
import { CheckCircle2, Package, Sparkles } from 'lucide-react';
import { Shop } from '../../types';
import { PLANS_CONFIG, isPro, resolveSellerCategory } from '../../config/plans';
import { useNavigate } from 'react-router-dom';
import { subscriptionClient, SubscriptionStatusResponse } from '../../services/subscriptionClient';

interface DashboardPlanCardProps {
  shop: Shop | null;
  productsCount: number;
  liveProductsCount: number;
  lifetimeUniqueVisitors?: number;
  lifetimeInterestEvents?: number;
}

const is2090OrLater = (value?: string | null) => {
  if (!value) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.getUTCFullYear() >= 2090;
};

const formatDate = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleDateString('en-ZW', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';
};

export const DashboardPlanCard: React.FC<DashboardPlanCardProps> = ({ shop, liveProductsCount }) => {
  const navigate = useNavigate();
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatusResponse | null>(null);
  const freePlan = PLANS_CONFIG.clothing.free;
  const proPlan = PLANS_CONFIG.clothing.premium;

  useEffect(() => {
    let active = true;
    if (shop?.id) {
      subscriptionClient.getStatus(shop.id)
        .then(result => { if (active) setSubscriptionStatus(result); })
        .catch(error => console.warn('[PLAN CARD] Could not load subscription details:', error?.message));
    }
    return () => { active = false; };
  }, [shop?.id]);

  const periodEnd = subscriptionStatus?.currentPeriodEnd || shop?.subscription_ends_at || null;
  const endMs = periodEnd ? new Date(periodEnd).getTime() : 0;
  const daysRemaining = endMs ? Math.ceil((endMs - Date.now()) / (24 * 60 * 60 * 1000)) : null;
  const lifetime = shop?.founding_member === true
    || subscriptionStatus?.lifetime === true
    || is2090OrLater(shop?.subscription_ends_at)
    || is2090OrLater(subscriptionStatus?.currentPeriodEnd);

  if (!shop || resolveSellerCategory(shop.page_type) !== 'clothing') return null;

  if (lifetime) {
    return (
      <button type="button" onClick={() => navigate('/pricing')} className="threadzw-plan-banner block w-full rounded-[22px] border border-[#B8DDB0] bg-white p-4 text-left shadow-[0_5px_20px_rgba(17,17,17,.05)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF5E7] text-[#5E9E48]"><Sparkles size={18} /></span>
            <span className="min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-[.13em] text-[#6B6B6B]">THREADZW PRO</span>
              <span className="mt-0.5 block truncate text-sm font-semibold text-[#111]">ThreadZW Pro · Founding Member</span>
            </span>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#B8DDB0] bg-[#EAF5E7] px-2.5 py-1 text-[10px] font-semibold text-[#397A31]"><CheckCircle2 size={12} /> Lifetime · Active</span>
        </div>
        <p className="mt-2 pl-[52px] text-[11px] text-[#6B6B6B]">Unlimited products · Paid once · Never expires</p>
        {liveProductsCount > 0 ? (
          <p className="mt-1 pl-[52px] text-[11px] font-medium text-[#6B6B6B]">{liveProductsCount} products live</p>
        ) : (
          <span className="ml-[52px] mt-1 inline-flex items-center gap-2 text-[11px] text-[#6B6B6B]">No products yet <span className="rounded-full bg-[#111] px-3 py-1.5 text-[10px] font-semibold text-white">Add your first product</span></span>
        )}
      </button>
    );
  }

  const wasPro = String(shop.plan || '').toLowerCase() === 'premium'
    || String(shop.plan || '').toLowerCase() === 'pro'
    || subscriptionStatus?.plan === 'premium';
  const expired = wasPro && Boolean(endMs) && endMs <= Date.now();
  const proActive = !expired
    && subscriptionStatus?.status !== 'expired'
    && (isPro(shop) || subscriptionStatus?.status === 'active')
    && (!endMs || endMs > Date.now());

  if (expired) {
    const hiddenProducts = Math.max(0, liveProductsCount - (freePlan.maxActiveListings || 0));
    return (
      <button type="button" onClick={() => navigate('/pricing')} className="threadzw-plan-banner block w-full rounded-[22px] border border-[#F0CACA] bg-[#FFF3F3] p-4 text-left shadow-[0_5px_20px_rgba(17,17,17,.04)]">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[10px] font-bold uppercase tracking-[.13em] text-[#B34A4A]">PRO EXPIRED</span>
          <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#111]">Renew</span>
        </div>
        <h3 className="mt-1 text-[15px] font-semibold text-[#111]">Your Pro plan ended</h3>
        <p className="mt-1 text-[11px] leading-relaxed text-[#6B6B6B]">{hiddenProducts} products are hidden from your store. Renew to show them again.</p>
      </button>
    );
  }

  if (proActive) {
    const cycle = subscriptionStatus?.billingCycle || 'monthly';
    const planName = cycle === 'yearly' ? 'Yearly' : 'Monthly';
    const endingSoon = daysRemaining !== null && daysRemaining > 0 && daysRemaining <= 7;
    return (
      <div className={`threadzw-plan-banner rounded-[22px] border p-4 shadow-[0_5px_20px_rgba(17,17,17,.04)] ${endingSoon ? 'border-[#E9D49A] bg-[#FFF8E8]' : 'border-[#B8DDB0] bg-[#EAF5E7]'}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${endingSoon ? 'bg-[#F8E9BE] text-[#946B17]' : 'bg-white text-[#5E9E48]'}`}><Sparkles size={18} /></span>
            <span className="min-w-0">
              <span className={`block text-[10px] font-bold uppercase tracking-[.13em] ${endingSoon ? 'text-[#946B17]' : 'text-[#397A31]'}`}>{endingSoon ? 'ENDING SOON' : 'THREADZW PRO'}</span>
              <span className="mt-0.5 block text-sm font-semibold text-[#111]">{endingSoon ? `Pro ends in ${daysRemaining} days` : planName}</span>
              {!endingSoon && periodEnd && <span className="mt-0.5 block text-[11px] text-[#6B6B6B]">Active until {formatDate(periodEnd)}</span>}
            </span>
          </div>
          <button type="button" onClick={() => navigate('/pricing')} className="threadzw-plan-banner-action shrink-0 rounded-full bg-[#111] px-3.5 py-2 text-[11px] font-semibold text-white">{endingSoon ? 'Renew' : 'Add time'}</button>
        </div>
      </div>
    );
  }

  const limit = freePlan.maxActiveListings || 0;
  const used = Math.min(liveProductsCount, limit);
  const reached = liveProductsCount >= limit;
  const progress = limit > 0 ? Math.min(100, (liveProductsCount / limit) * 100) : 0;
  return (
    <button type="button" onClick={() => navigate('/pricing')} className="threadzw-plan-banner block w-full rounded-[22px] border border-[#E5E5E5] bg-white p-4 text-left shadow-[0_5px_20px_rgba(17,17,17,.05)]">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF5E7] text-[#5E9E48]"><Package size={18} /></span>
        <div className="min-w-0 flex-1">
          <span className={`block text-[10px] font-bold uppercase tracking-[.13em] ${reached ? 'text-[#A36B17]' : 'text-[#397A31]'}`}>{reached ? 'LIMIT REACHED' : 'FREE PLAN'}</span>
          <h3 className="mt-0.5 truncate text-[14px] font-semibold text-[#111]">{reached ? `You've used all ${limit} free products` : `${used} of ${limit} products used`}</h3>
        </div>
      </div>
      <div className="ml-[52px] mt-2 h-1.5 overflow-hidden rounded-full bg-[#E8EDE6]">
        <div className={`h-full rounded-full ${reached ? 'bg-[#D6A13A]' : 'bg-[#5E9E48]'}`} style={{ width: `${progress}%` }} />
      </div>
      <div className="ml-[52px] mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="min-w-0 flex-1 text-[11px] leading-4 text-[#6B6B6B]">Go Pro for unlimited products and {proPlan.maxImagesPerListing} photos each.</span>
        <span className="inline-flex shrink-0 items-center rounded-full bg-[#111] px-4 py-2 text-[11px] font-semibold text-white">Upgrade</span>
        <span className="shrink-0 text-[10px] text-[#6B6B6B]">From ${proPlan.price} a month</span>
      </div>
    </button>
  );
};
