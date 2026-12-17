import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Sparkles, Check, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShopContext } from '../../context/ShopContext';
import { subscriptionClient } from '../../services/subscriptionClient';

export const SubscriptionCountdownBanner: React.FC = () => {
  const navigate = useNavigate();
  const { subscription } = useAuth();
  const { shop } = useShopContext();
  const [dismissed, setDismissed] = useState(false);
  const [isLifetime, setIsLifetime] = useState(shop?.founding_member === true);

  useEffect(() => {
    let active = true;
    if (!shop?.id) return;
    if (shop.founding_member === true) { setIsLifetime(true); return; }
    subscriptionClient.getStatus(shop.id)
      .then(status => { if (active && status.lifetime) setIsLifetime(true); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [shop?.id, shop?.founding_member]);

  const periodEnd = shop?.subscription_ends_at ? new Date(shop.subscription_ends_at) : null;
  const isPaidLifetime = shop?.payment_status === 'paid' && shop?.payment_required === false;
  const hasLifetimeEnd = Boolean(periodEnd && Number.isFinite(periodEnd.getTime()) && periodEnd.getUTCFullYear() >= 2090);

  if (isLifetime || shop?.founding_member === true || isPaidLifetime || hasLifetimeEnd) return null;

  if (dismissed) {
    return null;
  }

  return (
    <div className="bg-[#111111] border border-zinc-800 text-white rounded-2xl p-4 sm:p-5 shadow-lg mb-5 relative overflow-hidden transition-all font-sans">
      <div className="absolute top-0 right-0 w-64 h-64 bg-[#C6FF00]/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header Row */}
      <div className="flex items-center justify-between relative z-10">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#C6FF00] animate-pulse" />
          <h3 className="text-xs sm:text-sm font-extrabold text-white tracking-tight flex items-center gap-1.5 uppercase font-mono">
            <Sparkles size={14} className="text-[#C6FF00]" />
            ThreadZW Free Plan Active
          </h3>
        </div>

        <button 
          onClick={() => setDismissed(true)}
          className="p-1 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          title="Dismiss banner"
        >
          <X size={16} />
        </button>
      </div>

      {/* Feature Checkmarks Bar */}
      <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 my-3 py-2.5 px-3 bg-zinc-900/90 border border-zinc-800 rounded-xl text-xs font-bold text-zinc-200">
        <div className="flex items-center gap-1.5">
          <Check size={14} className="text-[#C6FF00] stroke-[3]" />
          <span>Free Storefront</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Check size={14} className="text-[#C6FF00] stroke-[3]" />
          <span>Up to 3 Products</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Check size={14} className="text-[#C6FF00] stroke-[3]" />
          <span>WhatsApp Ordering</span>
        </div>
      </div>

      {/* Subtext and Action */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1 relative z-10">
        <div className="text-center sm:text-left space-y-0.5">
          <p className="text-xs font-medium text-zinc-400">
            Your Free storefront is live and ready for WhatsApp orders. Premium with unlimited products is coming soon.
          </p>
        </div>
      </div>
    </div>
  );
};

