import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, CreditCard, ExternalLink, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useShop } from '../../hooks/useShop';
import { PLANS_CONFIG, isPro } from '../../config/plans';
import { subscriptionClient, SubscriptionStatusResponse } from '../../services/subscriptionClient';

type BillingChoice = 'monthly' | 'yearly';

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

const formatDuration = (months: number) => {
  const years = months / 12;
  if (Number.isInteger(years)) return `${years} year${years === 1 ? '' : 's'}`;
  return `${months} month${months === 1 ? '' : 's'}`;
};

const formatMoney = (amount: number) => '$' + (Number.isInteger(amount) ? String(amount) : amount.toFixed(2));
const formatHistoryMoney = (amount: number) => '$' + amount.toFixed(2);

export const PricingPlans: React.FC<PricingPlansProps> = ({ onBack, inSheet = false }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { shop } = useShop();
  const [status, setStatus] = useState<SubscriptionStatusResponse | null>(null);
  const [selectedCycle, setSelectedCycle] = useState<BillingChoice>('yearly');
  const [loadingCycle, setLoadingCycle] = useState<BillingChoice | null>(null);
  const [paymentError, setPaymentError] = useState(false);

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
  const lifetime = shop?.founding_member === true || status?.lifetime === true || isLifetimeEnd(periodEnd);
  const endMs = periodEnd ? new Date(periodEnd).getTime() : 0;
  const daysRemaining = endMs ? Math.ceil((endMs - Date.now()) / (24 * 60 * 60 * 1000)) : 0;
  const wasPro = ['premium', 'pro'].includes(String(shop?.plan || '').toLowerCase())
    || status?.plan === 'premium';
  const proActive = !lifetime && status?.status !== 'expired'
    && (isPro(shop) || status?.status === 'active')
    && (!endMs || endMs > Date.now());
  const endingSoon = proActive && daysRemaining > 0 && daysRemaining <= 7;
  const expired = !lifetime && wasPro && !proActive;
  const activeUntil = formatDate(periodEnd);
  const productLimit = freePlan.maxActiveListings ?? 0;
  const productsUsed = Math.min(Number(shop?.product_count || 0), productLimit);
  const yearlyMonths = proPlan.yearlyPeriodMonths ?? 0;
  const monthlyMonths = proPlan.billingPeriodMonths ?? 0;
  const yearlyPrice = proPlan.yearlyPrice ?? 0;
  const yearlyMonthly = yearlyMonths > 0 ? yearlyPrice / yearlyMonths : 0;
  const yearlySavings = proPlan.price > 0 && yearlyPrice > 0
    ? Math.round((1 - yearlyPrice / (proPlan.price * (yearlyMonths / monthlyMonths))) * 100)
    : 0;
  const selectedPrice = selectedCycle === 'yearly' ? yearlyPrice : proPlan.price;
  const selectedDuration = selectedCycle === 'yearly' ? yearlyMonths : monthlyMonths;
  const selectedDurationLabel = formatDuration(selectedDuration);
  const storeLink = shop ? `${window.location.origin}/shop/${shop.slug || shop.id}` : '';

  const adminWhatsApp = (import.meta as any).env?.NEXT_PUBLIC_ADMIN_WHATSAPP
    || (import.meta as any).env?.VITE_ADMIN_WHATSAPP
    || '';
  const whatsappMessage = encodeURIComponent(
    `Hi ThreadZW, I'd like to pay for ThreadZW Pro (${selectedCycle === 'yearly' ? 'Yearly' : 'Monthly'}) for ${shop?.name || 'my shop'}. Store link: ${storeLink}`
  );
  const whatsappUrl = adminWhatsApp
    ? `https://wa.me/${String(adminWhatsApp).replace(/[^0-9]/g, '')}?text=${whatsappMessage}`
    : '';

  const startPayment = async (cycle: BillingChoice) => {
    if (!shop?.id || loadingCycle) return;
    setSelectedCycle(cycle);
    setPaymentError(false);
    setLoadingCycle(cycle);
    try {
      const link = await subscriptionClient.createPaymentLink(shop.id, cycle);
      if (!link.url) throw new Error('NardoPay did not return a checkout link.');
      window.location.assign(link.url);
    } catch (error) {
      console.error('[PRICING] Could not create NardoPay payment link:', error);
      setPaymentError(true);
      setLoadingCycle(null);
    }
  };

  const paymentHistory = status?.paymentHistory || [];
  const statusContent = useMemo(() => {
    if (lifetime) return { pill: 'Lifetime', tone: 'green', heading: 'Founding member', body: 'Pro is yours for life.' };
    if (endingSoon) return { pill: 'Ends soon', tone: 'amber', heading: `Pro ends in ${daysRemaining} days`, body: 'Add time to keep all your products visible.' };
    if (expired) {
      const hidden = Math.max(0, Number(shop?.product_count || 0) - productLimit);
      return { pill: 'Expired', tone: 'red', heading: 'Your Pro plan ended', body: `${hidden} products are hidden from your store. Renew to show them again. Nothing is deleted.` };
    }
    if (proActive) return { pill: 'Active', tone: 'green', heading: 'ThreadZW Pro is active', body: activeUntil ? `Active until ${activeUntil}.` : 'Your Pro plan is active.' };
    return { pill: 'Free', tone: 'grey', heading: "You're on the Free plan", body: `${productsUsed} of ${productLimit} products used. Upgrade for unlimited products and more photos.` };
  }, [lifetime, endingSoon, daysRemaining, expired, shop?.product_count, productLimit, proActive, activeUntil, productsUsed]);

  const toneClasses: Record<string, string> = {
    green: 'bg-[#EAF5E7] text-[#397A31]',
    amber: 'bg-[#FFF4D9] text-[#946B17]',
    red: 'bg-[#FDECEC] text-[#B34A4A]',
    grey: 'bg-[#F1F2F4] text-[#606A78]',
  };

  return (
    <main className={`pricing-page ${inSheet ? 'w-full' : 'min-h-screen'} bg-[#F7F8FB] px-4 py-5 pb-[calc(96px+env(safe-area-inset-bottom))] font-sans text-[#111] sm:px-6 sm:py-7`}>
      <div className="mx-auto w-full max-w-xl">
        <header className="mb-6 flex items-center gap-3">
          <button type="button" onClick={onBack || (() => navigate('/dashboard'))} aria-label="Go back"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#111] shadow-[0_3px_14px_rgba(17,17,17,.05)]">
            <ArrowLeft size={19} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-[24px] font-bold leading-tight tracking-[-.035em] text-[#111]">Plans &amp; billing</h1>
            <p className="mt-1 text-[13px] text-[#6B7280]">Manage your ThreadZW Pro</p>
          </div>
        </header>

        <section className="mb-6 rounded-[28px] bg-white p-5 shadow-[0_8px_28px_rgba(17,24,39,.045)] sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-bold uppercase tracking-[.15em] text-[#7A869A]">Subscription status</p>
            <span className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${toneClasses[statusContent.tone]}`}>{statusContent.pill}</span>
          </div>
          <h2 className="mt-4 text-[28px] font-bold leading-tight tracking-[-.04em] text-[#111]">{statusContent.heading}</h2>
          <p className="mt-2 text-[13px] leading-5 text-[#6B7280]">{statusContent.body}</p>
          {!lifetime && !proActive && !expired && (
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#E8EDE6]">
              <div className="h-full rounded-full bg-[#5E9E48]" style={{ width: `${productLimit > 0 ? Math.min(100, (productsUsed / productLimit) * 100) : 0}%` }} />
            </div>
          )}
        </section>

        {!lifetime && (
          <>
            <section className="mb-5">
              <p className="mb-3 text-[13px] font-bold uppercase tracking-[.14em] text-[#7A869A]">Choose your plan</p>
              <div className="pricing-plan-grid grid grid-cols-2 gap-3">
                <button type="button" aria-pressed={selectedCycle === 'yearly'} onClick={() => setSelectedCycle('yearly')}
                  className={`relative min-w-0 rounded-[24px] bg-white p-4 pt-5 text-left shadow-[0_7px_24px_rgba(17,24,39,.045)] transition ${selectedCycle === 'yearly' ? 'border-[3px] border-[#111] p-[13px]' : 'border border-[#E5E7EB]'}`}>
                  <span className="absolute -top-3 left-3 rounded-full bg-[#111] px-3 py-1 text-[10px] font-bold tracking-[.08em] text-white">BEST VALUE</span>
                  {selectedCycle === 'yearly' && <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#111] text-white"><Check size={14} /></span>}
                  <span className="block text-[13px] font-semibold text-[#111]">Yearly</span>
                  <span className="mt-3 flex items-baseline gap-1">
                    <span className="text-[38px] font-bold leading-none tracking-[-.055em] text-[#111]">${yearlyMonthly.toFixed(2)}</span>
                    <span className="text-[13px] text-[#6B7280]">/mo</span>
                  </span>
                  <span className="mt-3 block text-[11px] leading-[1.45] text-[#6B7280]">Pay ${yearlyPrice} once for {yearlyMonths} months. Save {yearlySavings}%</span>
                </button>

                <button type="button" aria-pressed={selectedCycle === 'monthly'} onClick={() => setSelectedCycle('monthly')}
                  className={`relative min-w-0 rounded-[24px] bg-white p-4 text-left shadow-[0_7px_24px_rgba(17,24,39,.045)] transition ${selectedCycle === 'monthly' ? 'border-[3px] border-[#111] p-[13px]' : 'border border-[#E5E7EB]'}`}>
                  {selectedCycle === 'monthly' && <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#111] text-white"><Check size={14} /></span>}
                  <span className="block text-[13px] font-semibold text-[#111]">Monthly</span>
                  <span className="mt-3 flex items-baseline gap-1">
                    <span className="text-[38px] font-bold leading-none tracking-[-.055em] text-[#111]">${proPlan.price}</span>
                    <span className="text-[13px] text-[#6B7280]">/mo</span>
                  </span>
                  <span className="mt-3 block text-[11px] leading-[1.45] text-[#6B7280]">Pay ${proPlan.price} for {monthlyMonths} month{monthlyMonths === 1 ? '' : 's'}</span>
                </button>
              </div>
            </section>

            <ul className="mb-5 grid gap-2 rounded-[22px] bg-white p-4 shadow-[0_7px_24px_rgba(17,24,39,.035)]">
              <li className="flex items-center gap-2 text-[13px] text-[#111]"><Check size={16} className="shrink-0 text-[#5E9E48]" />Unlimited products</li>
              <li className="flex items-center gap-2 text-[13px] text-[#111]"><Check size={16} className="shrink-0 text-[#5E9E48]" />Up to {proPlan.maxImagesPerListing} photos per product</li>
              <li className="flex items-center gap-2 text-[13px] text-[#111]"><Check size={16} className="shrink-0 text-[#5E9E48]" />Your store stays online</li>
            </ul>

            <button type="button" onClick={() => startPayment(selectedCycle)} disabled={loadingCycle !== null}
              className="flex h-14 w-full items-center justify-between rounded-full bg-[#111] px-5 text-[15px] font-semibold text-white disabled:opacity-65">
              <span className="flex min-w-0 items-center gap-3">
                {loadingCycle ? <Loader2 size={19} className="animate-spin" /> : <CreditCard size={19} />}
                <span className="truncate">{loadingCycle ? 'Creating payment link…' : proActive ? `Add ${selectedDurationLabel} · ${formatMoney(selectedPrice)}` : `Pay ${formatMoney(selectedPrice)} with NardoPay`}</span>
              </span>
              {!loadingCycle && <ExternalLink size={18} className="shrink-0" />}
            </button>
            <p className="mt-3 text-center text-[12px] leading-5 text-[#6B7280]">You'll be redirected to NardoPay to pay with EcoCash or another available method. Plans are prepaid and don't renew automatically.</p>

            {paymentError && (
              <section role="alert" className="mt-4 rounded-[22px] border border-[#F3D0D0] bg-[#FFF1F1] p-4 text-[#111]">
                <p className="text-[13px] font-semibold">We couldn't start your payment. Please try again, or pay on WhatsApp.</p>
                <button type="button" onClick={() => startPayment(selectedCycle)} className="mt-3 rounded-full bg-[#111] px-4 py-2 text-[12px] font-semibold text-white">Try again</button>
              </section>
            )}

            <a href={whatsappUrl || undefined} onClick={event => { if (!whatsappUrl) event.preventDefault(); }}
              target="_blank" rel="noopener noreferrer"
              className="mt-3 block py-2 text-center text-[13px] font-semibold text-[#5E9E48] underline underline-offset-4">
              Prefer cash or EcoCash? Pay on WhatsApp
            </a>
            {!whatsappUrl && <p className="text-center text-[11px] text-[#6B7280]">WhatsApp payment is currently unavailable.</p>}
          </>
        )}

        <section className="mt-6 rounded-[28px] bg-white p-5 shadow-[0_8px_28px_rgba(17,24,39,.045)] sm:p-6">
          <h2 className="text-[17px] font-bold tracking-[-.02em] text-[#111]">Payment history</h2>
          {paymentHistory.length ? (
            <div className="mt-3 divide-y divide-[#EEF0F3]">
              {paymentHistory.map(payment => {
                const paidDate = formatDate(payment.paid_at || payment.created_at);
                const planValue = String(payment.plan || '').toLowerCase();
                const planLabel = planValue.includes('lifetime') ? 'Lifetime'
                  : payment.billing_cycle === 'yearly' || planValue.includes('year') ? 'Yearly' : 'Monthly';
                const paymentStatus = String(payment.status || '').toLowerCase();
                const pill = paymentStatus === 'paid' || paymentStatus === 'successful' || paymentStatus === 'verified' ? 'Paid'
                  : paymentStatus === 'failed' || paymentStatus === 'rejected' ? 'Failed' : 'Pending';
                const pillTone = pill === 'Paid' ? 'bg-[#EAF5E7] text-[#397A31]' : pill === 'Failed' ? 'bg-[#FDECEC] text-[#B34A4A]' : 'bg-[#FFF4D9] text-[#946B17]';
                return (
                  <div key={payment.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-[#111]">{planLabel}</p>
                      <p className="mt-1 text-[11px] text-[#6B7280]">{paidDate || 'Date unavailable'}</p>
                    </div>
                    <span className="shrink-0 text-[13px] font-semibold text-[#111]">{formatHistoryMoney(Number(payment.amount || 0))}</span>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${pillTone}`}>{pill}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-8 text-center text-[13px] text-[#9AA3B2]">No payments yet</p>
          )}
        </section>
      </div>
    </main>
  );
};

export default PricingPlans;
 + (Number.isInteger(amount) ? amount : amount.toFixed(2));
const formatHistoryMoney = (amount: number) => '

export const PricingPlans: React.FC<PricingPlansProps> = ({ onBack, inSheet = false }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { shop } = useShop();
  const [status, setStatus] = useState<SubscriptionStatusResponse | null>(null);
  const [selectedCycle, setSelectedCycle] = useState<BillingChoice>('yearly');
  const [loadingCycle, setLoadingCycle] = useState<BillingChoice | null>(null);
  const [paymentError, setPaymentError] = useState(false);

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
  const lifetime = shop?.founding_member === true || status?.lifetime === true || isLifetimeEnd(periodEnd);
  const endMs = periodEnd ? new Date(periodEnd).getTime() : 0;
  const daysRemaining = endMs ? Math.ceil((endMs - Date.now()) / (24 * 60 * 60 * 1000)) : 0;
  const wasPro = ['premium', 'pro'].includes(String(shop?.plan || '').toLowerCase())
    || status?.plan === 'premium';
  const proActive = !lifetime && status?.status !== 'expired'
    && (isPro(shop) || status?.status === 'active')
    && (!endMs || endMs > Date.now());
  const endingSoon = proActive && daysRemaining > 0 && daysRemaining <= 7;
  const expired = !lifetime && wasPro && !proActive;
  const activeUntil = formatDate(periodEnd);
  const productLimit = freePlan.maxActiveListings ?? 0;
  const productsUsed = Math.min(Number(shop?.product_count || 0), productLimit);
  const yearlyMonths = proPlan.yearlyPeriodMonths ?? 0;
  const monthlyMonths = proPlan.billingPeriodMonths ?? 0;
  const yearlyPrice = proPlan.yearlyPrice ?? 0;
  const yearlyMonthly = yearlyMonths > 0 ? yearlyPrice / yearlyMonths : 0;
  const yearlySavings = proPlan.price > 0 && yearlyPrice > 0
    ? Math.round((1 - yearlyPrice / (proPlan.price * (yearlyMonths / monthlyMonths))) * 100)
    : 0;
  const selectedPrice = selectedCycle === 'yearly' ? yearlyPrice : proPlan.price;
  const selectedDuration = selectedCycle === 'yearly' ? yearlyMonths : monthlyMonths;
  const selectedDurationLabel = formatDuration(selectedDuration);
  const storeLink = shop ? `${window.location.origin}/shop/${shop.slug || shop.id}` : '';

  const adminWhatsApp = (import.meta as any).env?.NEXT_PUBLIC_ADMIN_WHATSAPP
    || (import.meta as any).env?.VITE_ADMIN_WHATSAPP
    || '';
  const whatsappMessage = encodeURIComponent(
    `Hi ThreadZW, I'd like to pay for ThreadZW Pro (${selectedCycle === 'yearly' ? 'Yearly' : 'Monthly'}) for ${shop?.name || 'my shop'}. Store link: ${storeLink}`
  );
  const whatsappUrl = adminWhatsApp
    ? `https://wa.me/${String(adminWhatsApp).replace(/[^0-9]/g, '')}?text=${whatsappMessage}`
    : '';

  const startPayment = async (cycle: BillingChoice) => {
    if (!shop?.id || loadingCycle) return;
    setSelectedCycle(cycle);
    setPaymentError(false);
    setLoadingCycle(cycle);
    try {
      const link = await subscriptionClient.createPaymentLink(shop.id, cycle);
      if (!link.url) throw new Error('NardoPay did not return a checkout link.');
      window.location.assign(link.url);
    } catch (error) {
      console.error('[PRICING] Could not create NardoPay payment link:', error);
      setPaymentError(true);
      setLoadingCycle(null);
    }
  };

  const paymentHistory = status?.paymentHistory || [];
  const statusContent = useMemo(() => {
    if (lifetime) return { pill: 'Lifetime', tone: 'green', heading: 'Founding member', body: 'Pro is yours for life.' };
    if (endingSoon) return { pill: 'Ends soon', tone: 'amber', heading: `Pro ends in ${daysRemaining} days`, body: 'Add time to keep all your products visible.' };
    if (expired) {
      const hidden = Math.max(0, Number(shop?.product_count || 0) - productLimit);
      return { pill: 'Expired', tone: 'red', heading: 'Your Pro plan ended', body: `${hidden} products are hidden from your store. Renew to show them again. Nothing is deleted.` };
    }
    if (proActive) return { pill: 'Active', tone: 'green', heading: 'ThreadZW Pro is active', body: activeUntil ? `Active until ${activeUntil}.` : 'Your Pro plan is active.' };
    return { pill: 'Free', tone: 'grey', heading: "You're on the Free plan", body: `${productsUsed} of ${productLimit} products used. Upgrade for unlimited products and more photos.` };
  }, [lifetime, endingSoon, daysRemaining, expired, shop?.product_count, productLimit, proActive, activeUntil, productsUsed]);

  const toneClasses: Record<string, string> = {
    green: 'bg-[#EAF5E7] text-[#397A31]',
    amber: 'bg-[#FFF4D9] text-[#946B17]',
    red: 'bg-[#FDECEC] text-[#B34A4A]',
    grey: 'bg-[#F1F2F4] text-[#606A78]',
  };

  return (
    <main className={`pricing-page ${inSheet ? 'w-full' : 'min-h-screen'} bg-[#F7F8FB] px-4 py-5 pb-[calc(96px+env(safe-area-inset-bottom))] font-sans text-[#111] sm:px-6 sm:py-7`}>
      <div className="mx-auto w-full max-w-xl">
        <header className="mb-6 flex items-center gap-3">
          <button type="button" onClick={onBack || (() => navigate('/dashboard'))} aria-label="Go back"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#111] shadow-[0_3px_14px_rgba(17,17,17,.05)]">
            <ArrowLeft size={19} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-[24px] font-bold leading-tight tracking-[-.035em] text-[#111]">Plans &amp; billing</h1>
            <p className="mt-1 text-[13px] text-[#6B7280]">Manage your ThreadZW Pro</p>
          </div>
        </header>

        <section className="mb-6 rounded-[28px] bg-white p-5 shadow-[0_8px_28px_rgba(17,24,39,.045)] sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-bold uppercase tracking-[.15em] text-[#7A869A]">Subscription status</p>
            <span className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${toneClasses[statusContent.tone]}`}>{statusContent.pill}</span>
          </div>
          <h2 className="mt-4 text-[28px] font-bold leading-tight tracking-[-.04em] text-[#111]">{statusContent.heading}</h2>
          <p className="mt-2 text-[13px] leading-5 text-[#6B7280]">{statusContent.body}</p>
          {!lifetime && !proActive && !expired && (
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#E8EDE6]">
              <div className="h-full rounded-full bg-[#5E9E48]" style={{ width: `${productLimit > 0 ? Math.min(100, (productsUsed / productLimit) * 100) : 0}%` }} />
            </div>
          )}
        </section>

        {!lifetime && (
          <>
            <section className="mb-5">
              <p className="mb-3 text-[13px] font-bold uppercase tracking-[.14em] text-[#7A869A]">Choose your plan</p>
              <div className="pricing-plan-grid grid grid-cols-2 gap-3">
                <button type="button" aria-pressed={selectedCycle === 'yearly'} onClick={() => setSelectedCycle('yearly')}
                  className={`relative min-w-0 rounded-[24px] bg-white p-4 pt-5 text-left shadow-[0_7px_24px_rgba(17,24,39,.045)] transition ${selectedCycle === 'yearly' ? 'border-[3px] border-[#111] p-[13px]' : 'border border-[#E5E7EB]'}`}>
                  <span className="absolute -top-3 left-3 rounded-full bg-[#111] px-3 py-1 text-[10px] font-bold tracking-[.08em] text-white">BEST VALUE</span>
                  {selectedCycle === 'yearly' && <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#111] text-white"><Check size={14} /></span>}
                  <span className="block text-[13px] font-semibold text-[#111]">Yearly</span>
                  <span className="mt-3 flex items-baseline gap-1">
                    <span className="text-[38px] font-bold leading-none tracking-[-.055em] text-[#111]">${yearlyMonthly.toFixed(2)}</span>
                    <span className="text-[13px] text-[#6B7280]">/mo</span>
                  </span>
                  <span className="mt-3 block text-[11px] leading-[1.45] text-[#6B7280]">Pay ${yearlyPrice} once for {yearlyMonths} months. Save {yearlySavings}%</span>
                </button>

                <button type="button" aria-pressed={selectedCycle === 'monthly'} onClick={() => setSelectedCycle('monthly')}
                  className={`relative min-w-0 rounded-[24px] bg-white p-4 text-left shadow-[0_7px_24px_rgba(17,24,39,.045)] transition ${selectedCycle === 'monthly' ? 'border-[3px] border-[#111] p-[13px]' : 'border border-[#E5E7EB]'}`}>
                  {selectedCycle === 'monthly' && <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#111] text-white"><Check size={14} /></span>}
                  <span className="block text-[13px] font-semibold text-[#111]">Monthly</span>
                  <span className="mt-3 flex items-baseline gap-1">
                    <span className="text-[38px] font-bold leading-none tracking-[-.055em] text-[#111]">${proPlan.price}</span>
                    <span className="text-[13px] text-[#6B7280]">/mo</span>
                  </span>
                  <span className="mt-3 block text-[11px] leading-[1.45] text-[#6B7280]">Pay ${proPlan.price} for {monthlyMonths} month{monthlyMonths === 1 ? '' : 's'}</span>
                </button>
              </div>
            </section>

            <ul className="mb-5 grid gap-2 rounded-[22px] bg-white p-4 shadow-[0_7px_24px_rgba(17,24,39,.035)]">
              <li className="flex items-center gap-2 text-[13px] text-[#111]"><Check size={16} className="shrink-0 text-[#5E9E48]" />Unlimited products</li>
              <li className="flex items-center gap-2 text-[13px] text-[#111]"><Check size={16} className="shrink-0 text-[#5E9E48]" />Up to {proPlan.maxImagesPerListing} photos per product</li>
              <li className="flex items-center gap-2 text-[13px] text-[#111]"><Check size={16} className="shrink-0 text-[#5E9E48]" />Your store stays online</li>
            </ul>

            <button type="button" onClick={() => startPayment(selectedCycle)} disabled={loadingCycle !== null}
              className="flex h-14 w-full items-center justify-between rounded-full bg-[#111] px-5 text-[15px] font-semibold text-white disabled:opacity-65">
              <span className="flex min-w-0 items-center gap-3">
                {loadingCycle ? <Loader2 size={19} className="animate-spin" /> : <CreditCard size={19} />}
                <span className="truncate">{loadingCycle ? 'Creating payment link…' : proActive ? `Add ${selectedDurationLabel} · ${formatMoney(selectedPrice)}` : `Pay ${formatMoney(selectedPrice)} with NardoPay`}</span>
              </span>
              {!loadingCycle && <ExternalLink size={18} className="shrink-0" />}
            </button>
            <p className="mt-3 text-center text-[12px] leading-5 text-[#6B7280]">You'll be redirected to NardoPay to pay with EcoCash or another available method. Plans are prepaid and don't renew automatically.</p>

            {paymentError && (
              <section role="alert" className="mt-4 rounded-[22px] border border-[#F3D0D0] bg-[#FFF1F1] p-4 text-[#111]">
                <p className="text-[13px] font-semibold">We couldn't start your payment. Please try again, or pay on WhatsApp.</p>
                <button type="button" onClick={() => startPayment(selectedCycle)} className="mt-3 rounded-full bg-[#111] px-4 py-2 text-[12px] font-semibold text-white">Try again</button>
              </section>
            )}

            <a href={whatsappUrl || undefined} onClick={event => { if (!whatsappUrl) event.preventDefault(); }}
              target="_blank" rel="noopener noreferrer"
              className="mt-3 block py-2 text-center text-[13px] font-semibold text-[#5E9E48] underline underline-offset-4">
              Prefer cash or EcoCash? Pay on WhatsApp
            </a>
            {!whatsappUrl && <p className="text-center text-[11px] text-[#6B7280]">WhatsApp payment is currently unavailable.</p>}
          </>
        )}

        <section className="mt-6 rounded-[28px] bg-white p-5 shadow-[0_8px_28px_rgba(17,24,39,.045)] sm:p-6">
          <h2 className="text-[17px] font-bold tracking-[-.02em] text-[#111]">Payment history</h2>
          {paymentHistory.length ? (
            <div className="mt-3 divide-y divide-[#EEF0F3]">
              {paymentHistory.map(payment => {
                const paidDate = formatDate(payment.paid_at || payment.created_at);
                const planLabel = String(payment.plan || '').toLowerCase().includes('year') ? 'Yearly'
                  : String(payment.plan || '').toLowerCase().includes('lifetime') ? 'Lifetime' : 'Monthly';
                const paymentStatus = String(payment.status || '').toLowerCase();
                const pill = paymentStatus === 'paid' || paymentStatus === 'successful' || paymentStatus === 'verified' ? 'Paid'
                  : paymentStatus === 'failed' || paymentStatus === 'rejected' ? 'Failed' : 'Pending';
                const pillTone = pill === 'Paid' ? 'bg-[#EAF5E7] text-[#397A31]' : pill === 'Failed' ? 'bg-[#FDECEC] text-[#B34A4A]' : 'bg-[#FFF4D9] text-[#946B17]';
                return (
                  <div key={payment.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-[#111]">{planLabel}</p>
                      <p className="mt-1 text-[11px] text-[#6B7280]">{paidDate || 'Date unavailable'}</p>
                    </div>
                    <span className="shrink-0 text-[13px] font-semibold text-[#111]">{formatHistoryMoney(Number(payment.amount || 0))}</span>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${pillTone}`}>{pill}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-8 text-center text-[13px] text-[#9AA3B2]">No payments yet</p>
          )}
        </section>
      </div>
    </main>
  );
};

export default PricingPlans;
 + amount.toFixed(2);

export const PricingPlans: React.FC<PricingPlansProps> = ({ onBack, inSheet = false }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { shop } = useShop();
  const [status, setStatus] = useState<SubscriptionStatusResponse | null>(null);
  const [selectedCycle, setSelectedCycle] = useState<BillingChoice>('yearly');
  const [loadingCycle, setLoadingCycle] = useState<BillingChoice | null>(null);
  const [paymentError, setPaymentError] = useState(false);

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
  const lifetime = shop?.founding_member === true || status?.lifetime === true || isLifetimeEnd(periodEnd);
  const endMs = periodEnd ? new Date(periodEnd).getTime() : 0;
  const daysRemaining = endMs ? Math.ceil((endMs - Date.now()) / (24 * 60 * 60 * 1000)) : 0;
  const wasPro = ['premium', 'pro'].includes(String(shop?.plan || '').toLowerCase())
    || status?.plan === 'premium';
  const proActive = !lifetime && status?.status !== 'expired'
    && (isPro(shop) || status?.status === 'active')
    && (!endMs || endMs > Date.now());
  const endingSoon = proActive && daysRemaining > 0 && daysRemaining <= 7;
  const expired = !lifetime && wasPro && !proActive;
  const activeUntil = formatDate(periodEnd);
  const productLimit = freePlan.maxActiveListings ?? 0;
  const productsUsed = Math.min(Number(shop?.product_count || 0), productLimit);
  const yearlyMonths = proPlan.yearlyPeriodMonths ?? 0;
  const monthlyMonths = proPlan.billingPeriodMonths ?? 0;
  const yearlyPrice = proPlan.yearlyPrice ?? 0;
  const yearlyMonthly = yearlyMonths > 0 ? yearlyPrice / yearlyMonths : 0;
  const yearlySavings = proPlan.price > 0 && yearlyPrice > 0
    ? Math.round((1 - yearlyPrice / (proPlan.price * (yearlyMonths / monthlyMonths))) * 100)
    : 0;
  const selectedPrice = selectedCycle === 'yearly' ? yearlyPrice : proPlan.price;
  const selectedDuration = selectedCycle === 'yearly' ? yearlyMonths : monthlyMonths;
  const selectedDurationLabel = formatDuration(selectedDuration);
  const storeLink = shop ? `${window.location.origin}/shop/${shop.slug || shop.id}` : '';

  const adminWhatsApp = (import.meta as any).env?.NEXT_PUBLIC_ADMIN_WHATSAPP
    || (import.meta as any).env?.VITE_ADMIN_WHATSAPP
    || '';
  const whatsappMessage = encodeURIComponent(
    `Hi ThreadZW, I'd like to pay for ThreadZW Pro (${selectedCycle === 'yearly' ? 'Yearly' : 'Monthly'}) for ${shop?.name || 'my shop'}. Store link: ${storeLink}`
  );
  const whatsappUrl = adminWhatsApp
    ? `https://wa.me/${String(adminWhatsApp).replace(/[^0-9]/g, '')}?text=${whatsappMessage}`
    : '';

  const startPayment = async (cycle: BillingChoice) => {
    if (!shop?.id || loadingCycle) return;
    setSelectedCycle(cycle);
    setPaymentError(false);
    setLoadingCycle(cycle);
    try {
      const link = await subscriptionClient.createPaymentLink(shop.id, cycle);
      if (!link.url) throw new Error('NardoPay did not return a checkout link.');
      window.location.assign(link.url);
    } catch (error) {
      console.error('[PRICING] Could not create NardoPay payment link:', error);
      setPaymentError(true);
      setLoadingCycle(null);
    }
  };

  const paymentHistory = status?.paymentHistory || [];
  const statusContent = useMemo(() => {
    if (lifetime) return { pill: 'Lifetime', tone: 'green', heading: 'Founding member', body: 'Pro is yours for life.' };
    if (endingSoon) return { pill: 'Ends soon', tone: 'amber', heading: `Pro ends in ${daysRemaining} days`, body: 'Add time to keep all your products visible.' };
    if (expired) {
      const hidden = Math.max(0, Number(shop?.product_count || 0) - productLimit);
      return { pill: 'Expired', tone: 'red', heading: 'Your Pro plan ended', body: `${hidden} products are hidden from your store. Renew to show them again. Nothing is deleted.` };
    }
    if (proActive) return { pill: 'Active', tone: 'green', heading: 'ThreadZW Pro is active', body: activeUntil ? `Active until ${activeUntil}.` : 'Your Pro plan is active.' };
    return { pill: 'Free', tone: 'grey', heading: "You're on the Free plan", body: `${productsUsed} of ${productLimit} products used. Upgrade for unlimited products and more photos.` };
  }, [lifetime, endingSoon, daysRemaining, expired, shop?.product_count, productLimit, proActive, activeUntil, productsUsed]);

  const toneClasses: Record<string, string> = {
    green: 'bg-[#EAF5E7] text-[#397A31]',
    amber: 'bg-[#FFF4D9] text-[#946B17]',
    red: 'bg-[#FDECEC] text-[#B34A4A]',
    grey: 'bg-[#F1F2F4] text-[#606A78]',
  };

  return (
    <main className={`pricing-page ${inSheet ? 'w-full' : 'min-h-screen'} bg-[#F7F8FB] px-4 py-5 pb-[calc(96px+env(safe-area-inset-bottom))] font-sans text-[#111] sm:px-6 sm:py-7`}>
      <div className="mx-auto w-full max-w-xl">
        <header className="mb-6 flex items-center gap-3">
          <button type="button" onClick={onBack || (() => navigate('/dashboard'))} aria-label="Go back"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#111] shadow-[0_3px_14px_rgba(17,17,17,.05)]">
            <ArrowLeft size={19} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-[24px] font-bold leading-tight tracking-[-.035em] text-[#111]">Plans &amp; billing</h1>
            <p className="mt-1 text-[13px] text-[#6B7280]">Manage your ThreadZW Pro</p>
          </div>
        </header>

        <section className="mb-6 rounded-[28px] bg-white p-5 shadow-[0_8px_28px_rgba(17,24,39,.045)] sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-bold uppercase tracking-[.15em] text-[#7A869A]">Subscription status</p>
            <span className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${toneClasses[statusContent.tone]}`}>{statusContent.pill}</span>
          </div>
          <h2 className="mt-4 text-[28px] font-bold leading-tight tracking-[-.04em] text-[#111]">{statusContent.heading}</h2>
          <p className="mt-2 text-[13px] leading-5 text-[#6B7280]">{statusContent.body}</p>
          {!lifetime && !proActive && !expired && (
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#E8EDE6]">
              <div className="h-full rounded-full bg-[#5E9E48]" style={{ width: `${productLimit > 0 ? Math.min(100, (productsUsed / productLimit) * 100) : 0}%` }} />
            </div>
          )}
        </section>

        {!lifetime && (
          <>
            <section className="mb-5">
              <p className="mb-3 text-[13px] font-bold uppercase tracking-[.14em] text-[#7A869A]">Choose your plan</p>
              <div className="pricing-plan-grid grid grid-cols-2 gap-3">
                <button type="button" aria-pressed={selectedCycle === 'yearly'} onClick={() => setSelectedCycle('yearly')}
                  className={`relative min-w-0 rounded-[24px] bg-white p-4 pt-5 text-left shadow-[0_7px_24px_rgba(17,24,39,.045)] transition ${selectedCycle === 'yearly' ? 'border-[3px] border-[#111] p-[13px]' : 'border border-[#E5E7EB]'}`}>
                  <span className="absolute -top-3 left-3 rounded-full bg-[#111] px-3 py-1 text-[10px] font-bold tracking-[.08em] text-white">BEST VALUE</span>
                  {selectedCycle === 'yearly' && <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#111] text-white"><Check size={14} /></span>}
                  <span className="block text-[13px] font-semibold text-[#111]">Yearly</span>
                  <span className="mt-3 flex items-baseline gap-1">
                    <span className="text-[38px] font-bold leading-none tracking-[-.055em] text-[#111]">${yearlyMonthly.toFixed(2)}</span>
                    <span className="text-[13px] text-[#6B7280]">/mo</span>
                  </span>
                  <span className="mt-3 block text-[11px] leading-[1.45] text-[#6B7280]">Pay ${yearlyPrice} once for {yearlyMonths} months. Save {yearlySavings}%</span>
                </button>

                <button type="button" aria-pressed={selectedCycle === 'monthly'} onClick={() => setSelectedCycle('monthly')}
                  className={`relative min-w-0 rounded-[24px] bg-white p-4 text-left shadow-[0_7px_24px_rgba(17,24,39,.045)] transition ${selectedCycle === 'monthly' ? 'border-[3px] border-[#111] p-[13px]' : 'border border-[#E5E7EB]'}`}>
                  {selectedCycle === 'monthly' && <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#111] text-white"><Check size={14} /></span>}
                  <span className="block text-[13px] font-semibold text-[#111]">Monthly</span>
                  <span className="mt-3 flex items-baseline gap-1">
                    <span className="text-[38px] font-bold leading-none tracking-[-.055em] text-[#111]">${proPlan.price}</span>
                    <span className="text-[13px] text-[#6B7280]">/mo</span>
                  </span>
                  <span className="mt-3 block text-[11px] leading-[1.45] text-[#6B7280]">Pay ${proPlan.price} for {monthlyMonths} month{monthlyMonths === 1 ? '' : 's'}</span>
                </button>
              </div>
            </section>

            <ul className="mb-5 grid gap-2 rounded-[22px] bg-white p-4 shadow-[0_7px_24px_rgba(17,24,39,.035)]">
              <li className="flex items-center gap-2 text-[13px] text-[#111]"><Check size={16} className="shrink-0 text-[#5E9E48]" />Unlimited products</li>
              <li className="flex items-center gap-2 text-[13px] text-[#111]"><Check size={16} className="shrink-0 text-[#5E9E48]" />Up to {proPlan.maxImagesPerListing} photos per product</li>
              <li className="flex items-center gap-2 text-[13px] text-[#111]"><Check size={16} className="shrink-0 text-[#5E9E48]" />Your store stays online</li>
            </ul>

            <button type="button" onClick={() => startPayment(selectedCycle)} disabled={loadingCycle !== null}
              className="flex h-14 w-full items-center justify-between rounded-full bg-[#111] px-5 text-[15px] font-semibold text-white disabled:opacity-65">
              <span className="flex min-w-0 items-center gap-3">
                {loadingCycle ? <Loader2 size={19} className="animate-spin" /> : <CreditCard size={19} />}
                <span className="truncate">{loadingCycle ? 'Creating payment link…' : proActive ? `Add ${selectedDurationLabel} · ${formatMoney(selectedPrice)}` : `Pay ${formatMoney(selectedPrice)} with NardoPay`}</span>
              </span>
              {!loadingCycle && <ExternalLink size={18} className="shrink-0" />}
            </button>
            <p className="mt-3 text-center text-[12px] leading-5 text-[#6B7280]">You'll be redirected to NardoPay to pay with EcoCash or another available method. Plans are prepaid and don't renew automatically.</p>

            {paymentError && (
              <section role="alert" className="mt-4 rounded-[22px] border border-[#F3D0D0] bg-[#FFF1F1] p-4 text-[#111]">
                <p className="text-[13px] font-semibold">We couldn't start your payment. Please try again, or pay on WhatsApp.</p>
                <button type="button" onClick={() => startPayment(selectedCycle)} className="mt-3 rounded-full bg-[#111] px-4 py-2 text-[12px] font-semibold text-white">Try again</button>
              </section>
            )}

            <a href={whatsappUrl || undefined} onClick={event => { if (!whatsappUrl) event.preventDefault(); }}
              target="_blank" rel="noopener noreferrer"
              className="mt-3 block py-2 text-center text-[13px] font-semibold text-[#5E9E48] underline underline-offset-4">
              Prefer cash or EcoCash? Pay on WhatsApp
            </a>
            {!whatsappUrl && <p className="text-center text-[11px] text-[#6B7280]">WhatsApp payment is currently unavailable.</p>}
          </>
        )}

        <section className="mt-6 rounded-[28px] bg-white p-5 shadow-[0_8px_28px_rgba(17,24,39,.045)] sm:p-6">
          <h2 className="text-[17px] font-bold tracking-[-.02em] text-[#111]">Payment history</h2>
          {paymentHistory.length ? (
            <div className="mt-3 divide-y divide-[#EEF0F3]">
              {paymentHistory.map(payment => {
                const paidDate = formatDate(payment.paid_at || payment.created_at);
                const planLabel = String(payment.plan || '').toLowerCase().includes('year') ? 'Yearly'
                  : String(payment.plan || '').toLowerCase().includes('lifetime') ? 'Lifetime' : 'Monthly';
                const paymentStatus = String(payment.status || '').toLowerCase();
                const pill = paymentStatus === 'paid' || paymentStatus === 'successful' || paymentStatus === 'verified' ? 'Paid'
                  : paymentStatus === 'failed' || paymentStatus === 'rejected' ? 'Failed' : 'Pending';
                const pillTone = pill === 'Paid' ? 'bg-[#EAF5E7] text-[#397A31]' : pill === 'Failed' ? 'bg-[#FDECEC] text-[#B34A4A]' : 'bg-[#FFF4D9] text-[#946B17]';
                return (
                  <div key={payment.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-[#111]">{planLabel}</p>
                      <p className="mt-1 text-[11px] text-[#6B7280]">{paidDate || 'Date unavailable'}</p>
                    </div>
                    <span className="shrink-0 text-[13px] font-semibold text-[#111]">{formatHistoryMoney(Number(payment.amount || 0))}</span>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${pillTone}`}>{pill}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-8 text-center text-[13px] text-[#9AA3B2]">No payments yet</p>
          )}
        </section>
      </div>
    </main>
  );
};

export default PricingPlans;
