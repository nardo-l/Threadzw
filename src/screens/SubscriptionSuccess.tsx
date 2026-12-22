import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, MessageCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../hooks/useShop';
import { subscriptionClient } from '../services/subscriptionClient';

type PaymentState = 'checking' | 'active' | 'timeout';

const formatDate = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleDateString('en-ZW', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';
};

export const SubscriptionSuccess: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { shop, refreshShop } = useShop();
  const [state, setState] = useState<PaymentState>('checking');
  const [activeUntil, setActiveUntil] = useState('');
  const [paymentReference, setPaymentReference] = useState(() => shop?.payment_reference || new URLSearchParams(window.location.search).get('reference') || '');
  const refreshShopRef = useRef(refreshShop);
  refreshShopRef.current = refreshShop;
  const shopId = shop?.id || new URLSearchParams(window.location.search).get('shopId');

  useEffect(() => {
    let disposed = false;
    let checking = false;
    const startedAt = Date.now();
    const check = async () => {
      if (disposed || checking) return;
      if (Date.now() - startedAt >= 60000) {
        setState('timeout');
        return;
      }
      if (!user || !shopId) return;
      checking = true;
      try {
        const result = await subscriptionClient.getStatus(shopId);
        if (disposed) return;
        setPaymentReference(result.paymentReference || result.nardopayLinkCode || '');
        if (result.status === 'active' && result.plan === 'premium') {
          setActiveUntil(formatDate(result.currentPeriodEnd));
          setState('active');
          await refreshShopRef.current();
        }
      } catch (error) {
        console.warn('[SUBSCRIPTION SUCCESS] Payment status check failed:', error);
      } finally {
        checking = false;
      }
    };

    void check();
    const interval = window.setInterval(() => { void check(); }, 3000);
    const timeout = window.setTimeout(() => {
      if (!disposed) setState(current => current === 'active' ? 'active' : 'timeout');
    }, 60000);

    return () => {
      disposed = true;
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [user?.id, shopId]);

  const adminWhatsApp = (import.meta as any).env?.NEXT_PUBLIC_ADMIN_WHATSAPP
    || (import.meta as any).env?.VITE_ADMIN_WHATSAPP
    || '';
  const message = encodeURIComponent(
    `Hi ThreadZW, my NardoPay payment is still being confirmed. Shop: ${shop?.name || 'my shop'}. Payment reference: ${paymentReference || 'not available'}.`
  );
  const whatsappUrl = adminWhatsApp
    ? `https://wa.me/${String(adminWhatsApp).replace(/[^0-9]/g, '')}?text=${message}`
    : '';

  return (
    <main className="min-h-screen bg-[#F7F8FB] px-4 py-8 pb-[calc(96px+env(safe-area-inset-bottom))] text-[#111]">
      <div className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col items-center justify-center text-center">
        <button type="button" onClick={() => navigate('/dashboard')} className="mb-8 flex h-11 w-11 items-center justify-center self-start rounded-full bg-white text-[#111] shadow-sm" aria-label="Back to dashboard">
          <ArrowLeft size={19} />
        </button>
        {state === 'active' ? (
          <section className="w-full rounded-[28px] border border-[#CFE6C8] bg-white p-6 shadow-[0_8px_28px_rgba(17,24,39,.045)]">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EAF5E7] text-[#5E9E48]"><CheckCircle2 size={30} /></span>
            <h1 className="mt-5 text-[24px] font-bold tracking-[-.035em] text-[#111]">Payment received</h1>
            <p className="mt-2 text-[14px] leading-6 text-[#6B7280]">Pro is active{activeUntil ? ` until ${activeUntil}` : ''}.</p>
            <button type="button" onClick={() => navigate('/dashboard')} className="mt-6 h-12 w-full rounded-full bg-[#111] px-5 text-[14px] font-semibold text-white">Go to dashboard</button>
          </section>
        ) : state === 'checking' ? (
          <section className="w-full rounded-[28px] bg-white p-6 shadow-[0_8px_28px_rgba(17,24,39,.045)]">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EEF5EA] text-[#5E9E48]"><Loader2 size={28} className="animate-spin" /></span>
            <h1 className="mt-5 text-[22px] font-bold tracking-[-.035em] text-[#111]">Confirming your payment</h1>
            <p className="mt-2 text-[13px] leading-5 text-[#6B7280]">We're checking with ThreadZW and will update this page when your payment is confirmed.</p>
          </section>
        ) : (
          <section className="w-full rounded-[28px] border border-[#F0DFB8] bg-white p-6 shadow-[0_8px_28px_rgba(17,24,39,.045)]">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF4D9] text-[#946B17]"><Loader2 size={27} className="animate-spin" /></span>
            <h1 className="mt-5 text-[22px] font-bold tracking-[-.035em] text-[#111]">We're still confirming your payment</h1>
            <p className="mt-2 text-[13px] leading-5 text-[#6B7280]">This can take a few minutes. If your plan doesn't update, message us on WhatsApp.</p>
            {paymentReference && <p className="mt-4 rounded-xl bg-[#F7F8FB] px-3 py-2 text-[11px] text-[#6B7280]">Payment reference: <span className="font-semibold text-[#111]">{paymentReference}</span></p>}
            {whatsappUrl && <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#111] px-5 text-[14px] font-semibold text-white"><MessageCircle size={17} /> Message us on WhatsApp</a>}
            <button type="button" onClick={() => navigate('/dashboard')} className="mt-3 h-11 w-full rounded-full border border-[#E5E7EB] bg-white text-[13px] font-semibold text-[#111]">Back to dashboard</button>
          </section>
        )}
      </div>
    </main>
  );
};

export default SubscriptionSuccess;
