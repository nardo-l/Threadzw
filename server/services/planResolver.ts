// server/services/planResolver.ts

import { SellerCategory, SellerPlan } from '../../src/types.js';
import { PLANS_CONFIG } from '../../src/config/plans.js';

export interface ResolvedPlanDetails {
  category: SellerCategory;
  plan: SellerPlan;
  amount: number;
  currency: 'USD';
  billing_cycle: 'none' | 'monthly' | 'yearly';
  planName: string;
  description: string;
  periodMonths?: number;
}

export function resolveServerSellerCategory(pageType?: string | null): SellerCategory {
  if (!pageType) return 'clothing';
  const normalized = String(pageType).toLowerCase().trim();
  if (['vehicle', 'vehicles', 'car', 'dealership', 'auto'].includes(normalized)) return 'vehicles';
  if (['clothing', 'fashion', 'apparel', 'boutique'].includes(normalized)) return 'clothing';
  if (['general', 'standard', 'store'].includes(normalized)) return 'general';
  return 'clothing';
}

function envNumber(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`INVALID_CONFIGURATION: ${name} must be a positive number`);
  return value;
}

function envCurrency(): 'USD' {
  const currency = (process.env.THREADZW_CLOTHING_PRO_CURRENCY || 'USD').toUpperCase();
  if (currency !== 'USD') throw new Error('INVALID_CONFIGURATION: THREADZW_CLOTHING_PRO_CURRENCY must be USD');
  return 'USD';
}

/** The clothing plan catalog is shared with the client so displayed and charged amounts stay aligned. */
export function resolveProPlanForShop(
  shop: { id: string; page_type?: string | null; owner_id?: string | null },
  billingCycle: 'monthly' | 'yearly' = 'monthly'
): ResolvedPlanDetails {
  const category = resolveServerSellerCategory(shop.page_type);
  if (category === 'clothing') {
    const plan = PLANS_CONFIG.clothing.premium;
    const cycle = billingCycle === 'yearly' ? 'yearly' : 'monthly';
    const amount = cycle === 'yearly' ? (plan.yearlyPrice ?? plan.price) : plan.price;
    return {
      category,
      plan: 'premium',
      amount,
      currency: plan.currency,
      billing_cycle: cycle,
      planName: plan.name,
      description: `ThreadZW Pro prepaid ${cycle} plan`,
      periodMonths: cycle === 'yearly' ? plan.yearlyPeriodMonths : plan.billingPeriodMonths
    };
  }
  if (category === 'vehicles') {
    return {
      category: 'vehicles',
      plan: 'premium',
      amount: envNumber('THREADZW_VEHICLES_PRO_PRICE_USD', 30),
      currency: 'USD',
      billing_cycle: 'yearly',
      planName: 'Threadzw Premium',
      description: 'Premium seller tools for vehicle showrooms'
    };
  }
  if (category === 'general') {
    return {
      category: 'general',
      plan: 'premium',
      amount: envNumber('THREADZW_GENERAL_PRO_PRICE_USD', 9),
      currency: 'USD',
      billing_cycle: 'none',
      planName: 'Threadzw Premium',
      description: 'Premium seller tools for general stores'
    };
  }
  throw new Error('PLAN_UNAVAILABLE: Unsupported seller category');
}
