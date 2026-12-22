import React from 'react';
import { CheckCircle2, Package, Sparkles } from 'lucide-react';
import { Shop } from '../../types';
import { PLANS_CONFIG, isPro, resolveSellerCategory } from '../../config/plans';
import { useNavigate } from 'react-router-dom';

interface DashboardPlanCardProps { shop: Shop | null; productsCount: number; liveProductsCount: number; lifetimeUniqueVisitors?: number; lifetimeInterestEvents?: number; }

export const DashboardPlanCard: React.FC<DashboardPlanCardProps> = ({ shop, liveProductsCount }) => {
  const navigate = useNavigate();
  const freePlan = PLANS_CONFIG.clothing.free;
  const proPlan = PLANS_CONFIG.clothing.premium;
  if (!shop || resolveSellerCategory(shop.page_type) !== 'clothing') return null;
  const proActive = isPro(shop);
  const activeUntil = shop.active_until ? new Date(shop.active_until) : null;
  const activeUntilLabel = activeUntil && Number.isFinite(activeUntil.getTime()) ? activeUntil.toLocaleDateString('en-ZW', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const productCount = Math.max(0, liveProductsCount);
  const limit = freePlan.maxActiveListings || 3;
  const used = Math.min(productCount, limit);
  return (
    <section className="threadzw-plan-banner w-full rounded-[22px] border border-[#E5E5E5] bg-white p-4 text-left shadow-[0_5px_20px_rgba(17,17,17,.05)]">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF5E7] text-[#5E9E48]">{proActive ? <Sparkles size={18} /> : <Package size={18} />}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[.13em] text-[#6B6B6B]">YOUR PLAN</p>
          <p className="mt-0.5 text-sm font-semibold text-[#111]">{proActive ? 'ThreadZW Pro' : 'ThreadZW Free'}</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#B8DDB0] bg-[#EAF5E7] px-2.5 py-1 text-[10px] font-semibold text-[#397A31]">{proActive ? <><CheckCircle2 size={12} /> Pro active</> : 'Free plan'}</span>
      </div>
      {proActive ? (
        <div className="mt-3">
          <p className="text-[12px] font-semibold text-[#111]">Unlimited products · {proPlan.maxImagesPerListing} photos each</p>
          {activeUntilLabel && <p className="mt-1 text-[11px] text-[#6B6B6B]">Active until {activeUntilLabel}</p>}
          <p className="mt-1 text-[11px] text-[#6B6B6B]">{productCount} products live</p>
        </div>
      ) : (
        <div className="mt-3">
          <p className="text-[13px] font-semibold text-[#111]">{used} of {limit} products used</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E9E9EB]"><div className="h-full rounded-full bg-[#5E9E48] transition-[width]" style={{ width: `${Math.min(100, used / limit * 100)}%` }} /></div>
          <p className="mt-3 text-[12px] leading-relaxed text-[#6B6B6B]">Go Pro for unlimited products and {proPlan.maxImagesPerListing} photos each.</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => navigate('/pricing')} className="rounded-full bg-[#111] px-5 py-2.5 text-[12px] font-semibold text-white">Upgrade</button>
            <span className="text-[11px] text-[#6B6B6B]">From $2 a month</span>
          </div>
        </div>
      )}
    </section>
  );
};
