import { supabase } from '../lib/supabase';
import { SubscriptionStatus, BillingCycle, SellerCategory, SellerPlan } from '../types';

export interface CreatePaymentLinkResponse {
  success: boolean;
  linkCode: string;
  url: string;
  subscriptionId?: string;
  amount: number;
  currency: string;
  billingCycle: 'none' | 'monthly' | 'yearly';
  category: SellerCategory;
  redirectUrl?: string;
  error?: string;
  message?: string;
}

export interface ShopPaymentHistoryItem {
  id: string;
  plan?: string | null;
  billing_cycle?: string | null;
  status?: string | null;
  amount?: number | null;
  paid_at?: string | null;
  created_at?: string | null;
}

export interface SubscriptionStatusResponse {
  success: boolean;
  shopId: string;
  lifetime?: boolean;
  lifetimePayment?: {
    plan?: string | null;
    status?: string | null;
    amount?: number | null;
    paidAt?: string | null;
    provider?: string | null;
    reference?: string | null;
  } | null;
  plan: SellerPlan;
  category: SellerCategory;
  status: SubscriptionStatus;
  billingCycle: BillingCycle;
  amount: number;
  currency: string;
  currentPeriodStart?: string | null;
  currentPeriodEnd?: string | null;
  gracePeriodEnd?: string | null;
  cancelledAt?: string | null;
  nardopayLinkCode?: string | null;
  paymentVerificationStatus?: string | null;
  paymentSubmittedAt?: string | null;
  paymentVerifiedAt?: string | null;
  paymentRequired?: boolean;
  paymentReference?: string | null;
  paymentHistory?: ShopPaymentHistoryItem[];
  error?: string;
}

class SubscriptionClientService {
  private async getAuthToken(): Promise<string | null> {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token || null;
  }

  /** Creates a server-priced NardoPay checkout for the selected prepaid period. */
  public async createPaymentLink(shopId: string, billingCycle: 'monthly' | 'yearly' = 'monthly'): Promise<CreatePaymentLinkResponse> {
    const token = await this.getAuthToken();
    if (!token) throw new Error('Please sign in to upgrade your shop.');
    const response = await fetch('/api/subscriptions/create-payment-link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ shopId, billingCycle })
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error('Payment link creation failed');
    return data as CreatePaymentLinkResponse;
  }

  public async getStatus(shopId: string): Promise<SubscriptionStatusResponse> {
    const token = await this.getAuthToken();
    if (!token) throw new Error('Authentication required');
    const response = await fetch(`/api/subscriptions/status?shopId=${encodeURIComponent(shopId)}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || data.error || 'Failed to fetch payment status');
    return data as SubscriptionStatusResponse;
  }


}

export const subscriptionClient = new SubscriptionClientService();
