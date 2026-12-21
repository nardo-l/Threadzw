import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Loader2, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useShop } from '../../hooks/useShop';
import { PLANS_CONFIG, isPro } from '../../config/plans';
import { subscriptionClient, SubscriptionStatusResponse } from '../../services/subscriptionClient';

interface PricingPlansProps {
  onBack?: () => void;
  inSheet?: boolean;
}

const formatDate = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleDateString('en-ZW', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';
};

const isLifetimeEnd = (value?: string | null) => {
  if (!value) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.getUTCFullYear() >= 2090;
};

export const PricingPlans: React.FC<PricingPlansProps> = ({ onBack, inSheet = false }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { shop } = useShop();
  const [status, setStatus] = useState<SubscriptionStatusResponse | null>(null);
  const [loadingCycle, setLoadingCycle] = useState<'monthly' | 'yearly' | null>(null);

  useEffect(() => {
    let active = true;
    if (user && shop?.id) {
      subscriptionClient.getStatus(shop.id)
        .then(result => { if (active) setStatus(result); })
        .catch(error => console.warn('[PRICING] Could not load plan status:', error?.message));
    }
    return () => { active = false; };
  }, [user?.id, shop?.id]);

  const freePlan = PLANS_CONFIG.clothing.free;
  const proPlan = PLANS_CONFIG.clothing.premium;
  const periodEnd = status?.currentPeriodEnd || shop?.subscription_ends_at || null;
  const lifetime = shop?.founding_member === true || status?.lifetime === true
    || isLifetimeEnd(periodEnd);
  const hasFutureEnd = Boolean(periodEnd && new Date(periodEnd).getTime() > Date.now());
  const proActive = !lifetime && status?.status !== 'expired' && (isPro(shop) || status?.status === 'active')
    && (!periodEnd || hasFutureEnd);
  const activeUntil = formatDate(periodEnd);
  const yearlyMonthly = ((proPlan.yearlyPrice || 0) / 12).toFixed(2);
  const yearlySavings = proPlan.price > 0 && proPlan.yearlyPrice
    ? Math.round((1 - proPlan.yearlyPrice / (proPlan.price * 12)) * 100)
    : 0;
  const storeLink = shop ? `${window.location.origin}/shop/${shop.slug || shop.id}` : '';

  const adminWhatsApp = (import.meta as any).env?.NEXT_PUBLIC_ADMIN_WHATSAPP
    || (import.meta as any).env?.VITE_ADMIN_WHATSAPP
    || '';
  const whatsappMessage = encodeURIComponent(
    `Hi ThreadZW, I'd like to pay for the ${proActive ? 'Pro plan' : 'ThreadZW Pro'} for ${shop?.name || 'my shop'} (${storeLink}). Please help me arrange payment by EcoCash or cash.`
  );
  const whatsappUrl = adminWhatsApp
    ? `https://wa.me/${String(adminWhatsApp).replace(/[^0-9]/g, '')}?text=${whatsappMessage}`
    : '';

  const startPayment = async (cycle: 'monthly' | 'yearly') => {
    if (!shop?.id) {
      toast.error('Your shop details are still loading. Please try again.');
      return;
    }
    setLoadingCycle(cycle);
    try {
      const link = await subscriptionClient.createPaymentLink(shop.id, cycle);
      if (!link.url) throw new Error('NardoPay did not return a checkout link.');
      window.location.assign(link.url);
    } catch (error: any) {
      toast.error(error?.message || 'Could not start NardoPay checkout.');
      setLoadingCycle(null);
    }
  };

  const features = [
    `${freePlan.maxActiveListings} products`,
    `${freePlan.maxImagesPerListing} photos per product`,
    'Your store link',
    'Orders on WhatsApp',
  ];
  const proFeatures = [
    'Unlimited products',
    `${proPlan.maxImagesPerListing} photos per product`,
    'Everything in Free',
  ];

  return (
    <main className={`pricing-page min-h-screen bg-[#F4F4F5] px-4 py-5 pb-10 font-sans text-[#111] sm:px-6 sm:py-8 ${inSheet ? 'w-full' : ''}`}>
      <div className="mx-auto w-full max-w-xl">
        <header className="mb-7 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack || (() => navigate('/dashboard'))}
            aria-label="Go back"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#111] shadow-sm"
          >
            <ArrowLeft size={19} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.045em] text-[#111]">Choose your plan</h1>
            <p className="mt-1 text-[13px] leading-5 text-[#6B6B6B]">Start free. Upgrade when you're ready. No card needed to start.</p>
          </div>
        </header>

        {lifetime ? (
          <section className="mb-5 rounded-[22px] border border-[#B8DDB0] bg-[#EAF5E7] p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#5E9E48]"><Sparkles size={19} /></span>
              <div>
                <h2 className="text-base font-semibold text-[#111]">You have lifetime Pro</h2>
              </div>
            </div>
          </section>
        ) : (
          <>
            {proActive && activeUntil && (
              <div className="mb-4 rounded-2xl border border-[#B8DDB0] bg-[#EAF5E7] px-4 py-3 text-sm font-semibold text-[#245E27]">
                Active until {activeUntil}
              </div>
            )}

            <section className="mb-4 rounded-[22px] border border-[#E5E5E5] bg-white p-5 shadow-[0_8px_26px_rgba(17,17,17,.05)]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[.14em] text-[#6B6B6B]">Free</p>
                  <p className="mt-2 text-[34px] font-semibold leading-none tracking-[-.05em] text-[#111]">{'</p>
                </div>
                {!proActive && <span className="rounded-full bg-[#EEF6EB] px-3 py-1.5 text-[11px] font-semibold text-[#397A31]">Your current plan</span>}
              </div>
              <ul className="mt-5 space-y-3">
                {features.map(feature => <li key={feature} className="flex items-center gap-2.5 text-[13px] text-[#111]"><Check size={16} className="shrink-0 text-[#5E9E48]" />{feature}</li>)}
              </ul>
            </section>

            <section className="mb-4 rounded-[22px] border border-[#E5E5E5] bg-white p-5 shadow-[0_8px_26px_rgba(17,17,17,.05)]">
              <p className="text-[11px] font-bold uppercase tracking-[.14em] text-[#6B6B6B]">Monthly</p>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-[34px] font-semibold leading-none tracking-[-.05em] text-[#111]">${proPlan.price}</span>
                <span className="text-sm text-[#6B6B6B]">{`/ ${proPlan.billingCycle === "monthly" ? "month" : "year"}`}</span>
              </div>
              <ul className="mt-5 space-y-3">
                {proFeatures.map(feature => <li key={feature} className="flex items-center gap-2.5 text-[13px] text-[#111]"><Check size={16} className="shrink-0 text-[#5E9E48]" />{feature}</li>)}
              </ul>
              <button type="button" onClick={() => startPayment('monthly')} disabled={loadingCycle !== null} className="mt-5 flex min-h-12 w-full items-center justify-center rounded-full bg-[#111] px-5 py-3 text-[13px] font-semibold text-white disabled:opacity-60">
                {loadingCycle === 'monthly' ? <Loader2 size={17} className="animate-spin" /> : proActive ? 'Add 1 month' : `Pay $${proPlan.price} with NardoPay`}
              </button>
            </section>

            <section className="relative mb-4 rounded-[22px] border-2 border-[#5E9E48] bg-white p-5 shadow-[0_8px_26px_rgba(17,17,17,.06)]">
              <span className="absolute -top-3 left-5 rounded-full bg-[#EAF5E7] px-3 py-1 text-[10px] font-bold text-[#397A31]">Best value, save {yearlySavings}%</span>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-[.14em] text-[#6B6B6B]">Yearly</p>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-[34px] font-semibold leading-none tracking-[-.05em] text-[#111]">${proPlan.yearlyPrice}</span>
                <span className="text-sm text-[#6B6B6B]">{`/ ${proPlan.yearlyPeriodMonths ? "year" : "month"}`}</span>
              </div>
              <p className="mt-1 text-[12px] text-[#6B6B6B]">about ${yearlyMonthly} a month</p>
              <ul className="mt-5 space-y-3">
                {proFeatures.map(feature => <li key={feature} className="flex items-center gap-2.5 text-[13px] text-[#111]"><Check size={16} className="shrink-0 text-[#5E9E48]" />{feature}</li>)}
              </ul>
              <button type="button" onClick={() => startPayment('yearly')} disabled={loadingCycle !== null} className="mt-5 flex min-h-12 w-full items-center justify-center rounded-full bg-[#111] px-5 py-3 text-[13px] font-semibold text-white disabled:opacity-60">
                {loadingCycle === 'yearly' ? <Loader2 size={17} className="animate-spin" /> : proActive ? 'Add 1 year' : `Pay $${proPlan.yearlyPrice} with NardoPay`}
              </button>
            </section>

            <button
              type="button"
              onClick={() => {
                if (!whatsappUrl) {
                  toast.error('WhatsApp payment details are not configured yet.');
                  return;
                }
                window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
              }}
              className="mb-5 block w-full py-2 text-center text-[13px] font-semibold text-[#397A31] underline underline-offset-4"
            >
              Prefer EcoCash or cash? Pay on WhatsApp
            </button>
          </>
        )}

        {!lifetime && <div className="space-y-3 rounded-[18px] bg-white/70 p-4 text-[11px] leading-[1.65] text-[#6B6B6B]">
          <p>Plans are prepaid and don't renew automatically. Pro starts as soon as your payment is confirmed. If you pay on WhatsApp, we switch it on once we've confirmed your payment.</p>
          <p>If your plan ends, your shop goes back to Free. Nothing is deleted, and extra products are hidden until you renew.</p>
        </div>}
      </div>
    </main>
  );
};

export default PricingPlans;
 + freePlan.price}</p>
                </div>
                {!proActive && <span className="rounded-full bg-[#EEF6EB] px-3 py-1.5 text-[11px] font-semibold text-[#397A31]">Your current plan</span>}
              </div>
              <ul className="mt-5 space-y-3">
                {features.map(feature => <li key={feature} className="flex items-center gap-2.5 text-[13px] text-[#111]"><Check size={16} className="shrink-0 text-[#5E9E48]" />{feature}</li>)}
              </ul>
            </section>

            <section className="mb-4 rounded-[22px] border border-[#E5E5E5] bg-white p-5 shadow-[0_8px_26px_rgba(17,17,17,.05)]">
              <p className="text-[11px] font-bold uppercase tracking-[.14em] text-[#6B6B6B]">Monthly</p>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-[34px] font-semibold leading-none tracking-[-.05em] text-[#111]">${proPlan.price}</span>
                <span className="text-sm text-[#6B6B6B]">{`/ ${proPlan.billingCycle === "monthly" ? "month" : "year"}`}</span>
              </div>
              <ul className="mt-5 space-y-3">
                {proFeatures.map(feature => <li key={feature} className="flex items-center gap-2.5 text-[13px] text-[#111]"><Check size={16} className="shrink-0 text-[#5E9E48]" />{feature}</li>)}
              </ul>
              <button type="button" onClick={() => startPayment('monthly')} disabled={loadingCycle !== null} className="mt-5 flex min-h-12 w-full items-center justify-center rounded-full bg-[#111] px-5 py-3 text-[13px] font-semibold text-white disabled:opacity-60">
                {loadingCycle === 'monthly' ? <Loader2 size={17} className="animate-spin" /> : proActive ? 'Add 1 month' : `Pay $${proPlan.price} with NardoPay`}
              </button>
            </section>

            <section className="relative mb-4 rounded-[22px] border-2 border-[#5E9E48] bg-white p-5 shadow-[0_8px_26px_rgba(17,17,17,.06)]">
              <span className="absolute -top-3 left-5 rounded-full bg-[#EAF5E7] px-3 py-1 text-[10px] font-bold text-[#397A31]">Best value, save {yearlySavings}%</span>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-[.14em] text-[#6B6B6B]">Yearly</p>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-[34px] font-semibold leading-none tracking-[-.05em] text-[#111]">${proPlan.yearlyPrice}</span>
                <span className="text-sm text-[#6B6B6B]">{`/ ${proPlan.yearlyPeriodMonths ? "year" : "month"}`}</span>
              </div>
              <p className="mt-1 text-[12px] text-[#6B6B6B]">about ${yearlyMonthly} a month</p>
              <ul className="mt-5 space-y-3">
                {proFeatures.map(feature => <li key={feature} className="flex items-center gap-2.5 text-[13px] text-[#111]"><Check size={16} className="shrink-0 text-[#5E9E48]" />{feature}</li>)}
              </ul>
              <button type="button" onClick={() => startPayment('yearly')} disabled={loadingCycle !== null} className="mt-5 flex min-h-12 w-full items-center justify-center rounded-full bg-[#111] px-5 py-3 text-[13px] font-semibold text-white disabled:opacity-60">
                {loadingCycle === 'yearly' ? <Loader2 size={17} className="animate-spin" /> : proActive ? 'Add 1 year' : `Pay $${proPlan.yearlyPrice} with NardoPay`}
              </button>
            </section>

            <button
              type="button"
              onClick={() => {
                if (!whatsappUrl) {
                  toast.error('WhatsApp payment details are not configured yet.');
                  return;
                }
                window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
              }}
              className="mb-5 block w-full py-2 text-center text-[13px] font-semibold text-[#397A31] underline underline-offset-4"
            >
              Prefer EcoCash or cash? Pay on WhatsApp
            </button>
          </>
        )}

        {!lifetime && <div className="space-y-3 rounded-[18px] bg-white/70 p-4 text-[11px] leading-[1.65] text-[#6B6B6B]">
          <p>Plans are prepaid and don't renew automatically. Pro starts as soon as your payment is confirmed. If you pay on WhatsApp, we switch it on once we've confirmed your payment.</p>
          <p>If your plan ends, your shop goes back to Free. Nothing is deleted, and extra products are hidden until you renew.</p>
        </div>}
      </div>
    </main>
  );
};

export default PricingPlans;
