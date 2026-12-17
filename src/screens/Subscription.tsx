import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Clock, ExternalLink, Loader2, RefreshCw, Shirt, ReceiptText } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../hooks/useShop';
import { toast } from 'sonner';
import { subscriptionClient, THREADZW_NARDOPAY_MONTHLY_LINK, THREADZW_PREMIUM_PRICE, SubscriptionStatusResponse } from '../services/subscriptionClient';

const is2090OrLater = (value?: string | null) => {
  if (!value) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.getUTCFullYear() >= 2090;
};

const paymentMethod = (provider?: string | null) => {
  const value = String(provider || 'manual').toLowerCase();
  if (value.includes('ecocash')) return 'EcoCash';
  if (value.includes('cash')) return 'Cash';
  return 'Manual';
};

export const Subscription: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { shop, refreshShop, loading: shopLoading } = useShop();
  const [status, setStatus] = useState<SubscriptionStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);

  const loadStatus = async () => {
    if (!user || !shop?.id) { setLoading(false); return; }
    setLoading(true);
    try { setStatus(await subscriptionClient.getStatus(shop.id)); }
    catch (error: any) { console.warn('[SUBSCRIPTION] status:', error?.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (user && shop?.id) loadStatus(); }, [user?.id, shop?.id]);

  const lifetime = shop?.founding_member === true
    || status?.lifetime === true
    || is2090OrLater(shop?.subscription_ends_at)
    || is2090OrLater(status?.currentPeriodEnd);

  const pro = status ? status.plan === 'premium' : shop?.plan === 'premium' || shop?.plan === 'pro';
  const pending = status?.paymentVerificationStatus === 'pending' || status?.status === 'pending' || shop?.account_status === 'pending_payment';
  const trialActive = status?.status === 'trial';
  const trialEnd = status?.trialEndsAt ? new Date(status.trialEndsAt) : shop?.trial_ends_at ? new Date(shop.trial_ends_at) : null;
  const trialHoursLeft = trialEnd ? Math.max(0, Math.ceil((trialEnd.getTime() - Date.now()) / 3600000)) : 0;

  const startPayment = () => {
    if (!shop?.id) return toast.error('Shop details could not be loaded.');
    setPaying(true);
    window.location.assign(THREADZW_NARDOPAY_MONTHLY_LINK);
  };

  const refresh = async () => { await refreshShop(); await loadStatus(); };

  if (loading || shopLoading) return <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA]"><Loader2 className="animate-spin" /></div>;

  if (lifetime) {
    const receipt = status?.lifetimePayment;
    const paidAt = receipt?.paidAt ? new Date(receipt.paidAt) : null;
    const paidDate = paidAt && Number.isFinite(paidAt.getTime())
      ? paidAt.toLocaleDateString('en-ZW', { day: 'numeric', month: 'long', year: 'numeric' })
      : '—';
    return (
      <div className="min-h-screen bg-[#F8F9FA] p-4 sm:p-8 font-sans">
        <div className="w-full max-w-xl mx-auto">
          <button onClick={() => navigate('/dashboard')} className="flex items-center gap-2 text-xs font-bold text-zinc-600 mb-6"><ArrowLeft size={16} /> Back to Dashboard</button>
          <div className="bg-white border border-emerald-200 rounded-3xl p-6 sm:p-8 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-700 text-[10px] font-black uppercase tracking-wider"><ReceiptText size={15} /> Payment receipt</div>
            <h1 className="mt-3 text-2xl font-black text-zinc-950">ThreadZW Pro · Founding Member</h1>
            <div className="mt-3 inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">Lifetime</div>
            <div className="mt-6 divide-y divide-zinc-100">
              <div className="flex justify-between gap-4 py-4 text-sm"><span className="text-zinc-500">Plan</span><span className="text-right font-semibold text-zinc-900">ThreadZW Pro · Founding Member</span></div>
              <div className="flex justify-between gap-4 py-4 text-sm"><span className="text-zinc-500">Access</span><span className="font-semibold text-zinc-900">Lifetime</span></div>
              <div className="flex justify-between gap-4 py-4 text-sm"><span className="text-zinc-500">Amount paid</span><span className="font-semibold text-zinc-900">$10 USD</span></div>
              <div className="flex justify-between gap-4 py-4 text-sm"><span className="text-zinc-500">Date paid</span><span className="text-right font-semibold text-zinc-900">{paidDate}</span></div>
              <div className="flex justify-between gap-4 py-4 text-sm"><span className="text-zinc-500">Payment method</span><span className="font-semibold text-zinc-900">{paymentMethod(receipt?.provider)}</span></div>
              <div className="flex justify-between gap-4 py-4 text-sm"><span className="text-zinc-500">Reference</span><span className="max-w-[65%] break-all text-right font-semibold text-zinc-900">{receipt?.reference || '—'}</span></div>
            </div>
            <div className="mt-5 rounded-2xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">Your founding membership is active. Paid once, never expires.</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] p-4 sm:p-8 font-sans">
      <div className="w-full max-w-xl mx-auto">
        <button onClick={() => navigate('/dashboard')} className="flex items-center gap-2 text-xs font-bold text-zinc-600 mb-6"><ArrowLeft size={16} /> Back to Dashboard</button>
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-200 text-zinc-800 text-[10px] font-bold tracking-wider mb-2"><Shirt size={12} /> CLOTHING MERCHANT</div>
          <h1 className="text-3xl font-black uppercase tracking-tight">Manage your ThreadZW Pro access.</h1>
          <p className="text-sm text-zinc-500 mt-2">3 days of unlimited Pro access, then $1.59/month.</p>
        </div>

        {trialActive && !pending && !pro && <div className="bg-lime-50 border border-lime-200 rounded-3xl p-5 mb-5"><div className="flex gap-3"><Clock className="text-lime-700 shrink-0" size={20} /><div><h2 className="text-sm font-black text-lime-950">YOUR UNLIMITED TRIAL IS ACTIVE</h2><p className="text-xs text-lime-900 mt-1 leading-relaxed">{trialHoursLeft > 24 ? `${Math.ceil(trialHoursLeft / 24)} days` : `${trialHoursLeft} hours`} left. You can use all Pro features now. When the trial ends, your shop stays online in view-only mode until your $1.59 monthly payment is verified.</p></div></div></div>}
        {pending && !pro && <div className="bg-amber-50 border border-amber-200 rounded-3xl p-5 mb-5"><div className="flex gap-3"><Clock className="text-amber-600 shrink-0" size={20} /><div><h2 className="text-sm font-black text-amber-950">PAYMENT AWAITING APPROVAL</h2><p className="text-xs text-amber-800 mt-1 leading-relaxed">Your shop is pending payment verification. The ThreadZW team will activate Pro after approval.</p><button onClick={refresh} className="mt-3 inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-600 text-white text-[11px] font-bold"><RefreshCw size={13} /> Refresh status</button></div></div></div>}

        <div className="bg-zinc-950 text-white p-7 rounded-3xl border border-zinc-800 shadow-sm">
          <div className="flex items-start justify-between gap-4"><div><span className="text-[10px] font-black uppercase bg-[#C6FF00] text-zinc-900 px-3 py-1 rounded-full">Monthly Pro</span><h2 className="text-2xl font-black uppercase mt-3">ThreadZW Pro</h2></div><div className="text-right"><span className="text-3xl font-black text-[#C6FF00]">${THREADZW_PREMIUM_PRICE}</span><span className="block text-xs text-zinc-400">/ month</span></div></div>
          <div className="mt-6 pt-5 border-t border-zinc-800 space-y-3 text-sm font-semibold text-zinc-200">{['Unlimited products while Pro is active','Published customer-facing storefront','Premium storefront tools','Storefront analytics','Admin-verified monthly access'].map(feature => <div key={feature} className="flex gap-2"><Check size={16} className="text-[#C6FF00] shrink-0" /> {feature}</div>)}</div>
          {!pro && !pending && !trialActive && <button onClick={startPayment} disabled={paying} className="w-full mt-7 py-4 rounded-2xl bg-[#C6FF00] text-zinc-950 font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2">{paying ? <Loader2 size={18} className="animate-spin" /> : <ExternalLink size={18} />} Pay $1.59/month</button>}
          {pending && !pro && <div className="mt-7 p-4 rounded-2xl bg-amber-400/10 border border-amber-400/30 text-center text-sm font-bold text-amber-200">Payment submitted — awaiting admin approval</div>}
          {pro && <div className="mt-7 p-4 rounded-2xl bg-[#C6FF00]/10 border border-[#C6FF00]/30 text-center text-sm font-black text-[#C6FF00]">PREMIUM ACTIVE</div>}
        </div>
        <p className="text-center text-[11px] text-zinc-500 mt-5">The first 3 days include unlimited Pro access. After the trial, your storefront stays online in view-only mode until you pay $1.59 and the ThreadZW team verifies your payment. Payments do not activate Pro automatically.</p>
      </div>
    </div>
  );
};
