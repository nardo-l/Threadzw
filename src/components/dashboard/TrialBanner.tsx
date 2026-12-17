import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useShop } from '../../hooks/useShop';
import { subscriptionClient } from '../../services/subscriptionClient';

export const TrialBanner = () => {
  const navigate = useNavigate();
  const { shop } = useShop();
  const [lifetime, setLifetime] = useState(false);
  const [statusChecked, setStatusChecked] = useState(false);

  useEffect(() => {
    let active = true;
    if (!shop?.id) { setStatusChecked(true); return; }
    setStatusChecked(false);
    if (shop.founding_member === true) { setLifetime(true); setStatusChecked(true); return; }
    subscriptionClient.getStatus(shop.id)
      .then(status => { if (active && status.lifetime) setLifetime(true); })
      .catch(() => undefined)
      .finally(() => { if (active) setStatusChecked(true); });
    return () => { active = false; };
  }, [shop?.id, shop?.founding_member]);

  if (!statusChecked || lifetime || shop?.founding_member === true || !shop?.trial_ends_at) return null;

  const trialEnds = new Date(shop.trial_ends_at);
  const now = new Date();
  const diffTime = trialEnds.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) {
    return (
      <div className="bg-red-500 text-white p-3 text-center font-semibold text-sm">
        Your free trial has ended. <span className="underline cursor-pointer ml-2" onClick={() => navigate('/subscription')}>Upgrade now to continue</span>
      </div>
    );
  }

  return (
    <div className="bg-[#bef715] text-zinc-900 p-3 text-center font-semibold text-sm">
      🚀 Welcome! You have {diffDays} {diffDays === 1 ? 'day' : 'days'} left on your free trial. <span className="underline cursor-pointer ml-2" onClick={() => navigate('/subscription')}>Upgrade now</span>
    </div>
  );
};
