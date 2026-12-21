import { PLANS_CONFIG } from '../config/plans';
export * from '../config/plans';

export const FREE_TRIAL_DAYS = 0;

export interface PlanDetails {
  name: string;
  monthly: {
    firstMonth: number;
    recurring: number;
  };
  maxProducts: number;
  featuredDays: number;
}

export const PLANS: Record<string, PlanDetails> = {
  shop: {
    name: 'Clothing Free Tier',
    monthly: {
      firstMonth: 0,
      recurring: 0,
    },
    maxProducts: PLANS_CONFIG.clothing.free.maxActiveListings as number,
    featuredDays: 0,
  },
};

export const getPlanAmount = (plan: string, billingCycle: string, _isFirstPeriod: boolean) => {
  if (plan === 'pro' && billingCycle === 'yearly') return PLANS_CONFIG.clothing.premium.yearlyPrice as number;
  if (plan === 'pro') return PLANS_CONFIG.clothing.premium.price;
  return 0;
};

export const formatAmount = (amount: number) => `$${amount.toFixed(2)}`;
