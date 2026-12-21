import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Grid2X2, Loader2, RefreshCw, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../hooks/useShop';
import { subscriptionClient } from '../services/subscriptionClient';

type PaymentState = 'checking' | 'pending' | 'active';

export const SubscriptionSuccess: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { shop, refreshShop } = useShop();
  const [state, setState] = useState<PaymentState>('checking');
  const [refreshing, setRefreshing] = useState(false);
  const shopId = shop?.id || new URLSearchParams(window.location.search).get('shopId');

  const checkPaymentStatus = useCallback(async () => {
    if (!user || !shopId) {
      setState('pending');
      return;
    }
    try {
      const status = await subscriptionClient.getStatus(shopId);
      setState(status.status === 'active' && status.plan === 'premium' ? 'active' : 'pending');
    } catch (error) {
      console.warn('[SUBSCRIPTION SUCCESS] status check:', error);
      setState('pending');
    }
  }, [user?.id, shopId]);

  useEffect(() => { checkPaymentStatus(); }, [checkPaymentStatus]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshShop();
      await checkPaymentStatus();
    } finally {
      setRefreshing(false);
    }
  };

  if (state === 'checking') {
    return <main className="flex min-h-screen items-center justify-center bg-[#F4F4F5] text-[#111]"><Loader2 size={28} className="animate-spin" /></main>;
  }

  const active = state === 'active';
  return (
    <main className="min-h-screen bg-[#F4F4F5] px-4 py-8 pb-10 text-[#111]">
      <div className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col items-center justify-center text-center">
        <header className="mb-12 flex w-full items-center justify-between">
          <span className="text-xl font-semibold tracking-tight">ThreadZW</span>
          <button type="button" aria-label="Go to dashboard" onClick={() => navigate('/dashboard')} className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#111]"><X size={20} /></button>
        </header>
        <span className={`flex h-20 w-20 items-center justify-center rounded-full ${active ? 'bg-[#EAF5E7] text-[#5E9E48]' : 'bg-[#FFF4DE] text-[#9A701B]'}`}>
          {active ? <CheckCircle2 size={42} /> : <Loader2 size={34} className="animate-spin" />}
        </span>
        <p className={`mt-6 text-[11px] font-bold uppercase tracking-[.16em] ${active ? 'text-[#397A31]' : 'text-[#946B17]'}`}>{active ? 'Payment confirmed' : 'Confirming payment'}</p>
        <h1 className="mt-3 text-[32px] font-semibold leading-tight tracking-[-.04em]">{active ? 'Your Pro plan is active.' : 'Your payment is being confirmed.'}</h1>
        <p className="mt-3 max-w-sm text-sm leading-6 text-[#6B6B6B]">{active ? 'Your shop has been upgraded. You can continue managing your products.' : 'NardoPay will notify ThreadZW when your payment is confirmed. Your plan will update automatically once confirmation arrives.'}</p>
        <button type="button" onClick={() => navigate('/dashboard')} className="mt-8 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#111] px-5 py-3 text-sm font-semibold text-white"><Grid2X2 size={17} /> Go to Dashboard <ArrowRight size={17} /></button>
        {!active && <button type="button" onClick={handleRefresh} disabled={refreshing} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#E5E5E5] bg-white px-5 py-3 text-sm font-semibold text-[#111] disabled:opacity-60">{refreshing ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} Refresh payment status</button>}
      </div>
    </main>
  );
};

export default SubscriptionSuccess;
