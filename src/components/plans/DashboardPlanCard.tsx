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
  return (
    <button type="button" onClick={() => navigate('/pricing')} className="threadzw-plan-banner block w-full rounded-[22px] border border-[#E5E5E5] bg-white p-4 text-left shadow-[0_5px_20px_rgba(17,17,17,.05)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF5E7] text-[#5E9E48]">{proActive ? <Sparkles size={18} /> : <Package size={18} />}</span>
          <span className="min-w-0"><span className="block text-[10px] font-bold uppercase tracking-[.13em] text-[#6B6B6B]">YOUR PLAN</span><span className="mt-0.5 block truncate text-sm font-semibold text-[#111]">{proActive ? 'ThreadZW Pro' : 'ThreadZW Free'}</span></span>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#B8DDB0] bg-[#EAF5E7] px-2.5 py-1 text-[10px] font-semibold text-[#397A31]">{proActive ? <><CheckCircle2 size={12} /> Pro active</> : 'Free plan'}</span>
      </div>
      <p className="mt-2 pl-[52px] text-[11px] text-[#6B6B6B]">{proActive ? 'Unlimited products · ' + proPlan.maxImagesPerListing + ' photos per product' + (activeUntilLabel ? ' · Active until ' + activeUntilLabel : '') : freePlan.maxActiveListings + ' products · ' + freePlan.maxImagesPerListing + ' photos per product'}</p>
      <p className="mt-1 pl-[52px] text-[11px] font-medium text-[#6B6B6B]">{proActive ? productCount + ' products live' : Math.min(productCount, freePlan.maxActiveListings || 0) + ' of ' + freePlan.maxActiveListings + ' products live'}</p>
    </button>
  );
};
