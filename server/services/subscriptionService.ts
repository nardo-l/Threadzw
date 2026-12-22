import { serverSupabase } from '../middleware/auth.js';
import { PLANS_CONFIG } from '../../src/config/plans.js';
import { resolveServerSellerCategory, resolveProPlanForShop } from './planResolver.js';
import { nardopayClient } from '../lib/nardopayClient.js';

const SUCCESS_REDIRECT = 'https://threadzw.vercel.app/subscription/success';

export class SubscriptionService {
  public async createPaymentLink(params: { userId: string; shopId: string; origin?: string; billingCycle?: 'monthly' | 'yearly' }) {
    const { userId, shopId } = params;
    if (!userId) throw new Error('UNAUTHORIZED: Authentication is required');
    if (!shopId) throw new Error('INVALID_SHOP: shopId is required');

    const { data: shop, error: shopError } = await serverSupabase
      .from('shops')
      .select('id, owner_id, name, page_type')
      .eq('id', shopId)
      .maybeSingle();
    if (shopError || !shop) throw new Error('INVALID_SHOP: Shop not found');
    if (shop.owner_id !== userId) throw new Error('UNAUTHORIZED: You do not own this shop');

    const category = resolveServerSellerCategory(shop.page_type);
    if (category !== 'clothing') throw new Error('UNSUPPORTED_CATEGORY: Clothing subscriptions are currently supported here');
    const plan = resolveProPlanForShop({ id: shop.id, page_type: shop.page_type }, params.billingCycle || 'monthly');
    const now = new Date().toISOString();

    let { data: existingSubscription, error: existingError } = await serverSupabase
      .from('subscriptions')
      .select('id')
      .eq('shop_id', shop.id)
      .maybeSingle();
    if (existingError) throw new Error(`SUBSCRIPTION_ATTEMPT_FAILED: ${existingError.message}`);
    if (!existingSubscription) {
      const { data: profileSubscription, error: profileSubscriptionError } = await serverSupabase
        .from('subscriptions')
        .select('id')
        .eq('profile_id', userId)
        .maybeSingle();
      if (profileSubscriptionError) throw new Error(`SUBSCRIPTION_ATTEMPT_FAILED: ${profileSubscriptionError.message}`);
      existingSubscription = profileSubscription;
    }

    const subscriptionData = {
      profile_id: userId,
      owner_id: userId,
      shop_id: shop.id,
      category: 'clothing',
      plan: 'premium',
      billing_cycle: plan.billing_cycle,
      amount: plan.amount,
      currency: plan.currency,
      status: 'pending',
      provider: 'nardopay',
      nardopay_link_code: null,
      updated_at: now
    };

    let subscriptionId: string;
    if (existingSubscription) {
      const { data, error } = await serverSupabase
        .from('subscriptions')
        .update(subscriptionData)
        .eq('id', existingSubscription.id)
        .select('id')
        .single();
      if (error || !data) throw new Error(`SUBSCRIPTION_ATTEMPT_FAILED: ${error?.message || 'Unable to update subscription'}`);
      subscriptionId = data.id;
    } else {
      const { data, error } = await serverSupabase
        .from('subscriptions')
        .insert({ ...subscriptionData, created_at: now })
        .select('id')
        .single();
      if (error || !data) throw new Error(`SUBSCRIPTION_ATTEMPT_FAILED: ${error?.message || 'Unable to create subscription'}`);
      subscriptionId = data.id;
    }

    const appOrigin = (params.origin || process.env.APP_URL || SUCCESS_REDIRECT.replace('/subscription/success', '')).replace(/\/$/, '');
    const redirectUrl = `${appOrigin}/subscription/success?shopId=${encodeURIComponent(shop.id)}`;
    const webhookUrl = `${appOrigin}/api/subscriptions/webhook`;
    const paymentLink = await nardopayClient.createPaymentLink({
      link_type: 'payment',
      product_name: 'ThreadZW Pro',
      amount: plan.amount,
      currency: plan.currency,
      description: plan.description,
      webhook_url: webhookUrl,
      redirect_url: redirectUrl,
      metadata: {
        profile_id: userId,
        shop_id: shop.id,
        subscription_id: subscriptionId,
        category: 'clothing',
        billing_cycle: plan.billing_cycle,
        amount: String(plan.amount),
        currency: plan.currency
      },
      plan_name: 'ThreadZW Pro',
      billing_cycle: plan.billing_cycle as 'monthly' | 'yearly'
    });

    const { error: linkSaveError } = await serverSupabase
      .from('subscriptions')
      .update({ nardopay_link_code: paymentLink.link_code, updated_at: new Date().toISOString() })
      .eq('id', subscriptionId);
    if (linkSaveError) throw new Error(`SUBSCRIPTION_ATTEMPT_FAILED: Could not save payment link reference: ${linkSaveError.message}`);
    const { error: referenceSaveError } = await serverSupabase
      .from('shops')
      .update({ payment_reference: paymentLink.link_code, payment_amount: plan.amount, payment_currency: plan.currency, updated_at: new Date().toISOString() })
      .eq('id', shop.id);
    if (referenceSaveError) throw new Error(`SUBSCRIPTION_ATTEMPT_FAILED: Could not save shop payment reference: ${referenceSaveError.message}`);

    return {
      success: true,
      url: paymentLink.url,
      linkCode: paymentLink.link_code,
      subscriptionId,
      amount: plan.amount,
      currency: plan.currency,
      billingCycle: plan.billing_cycle,
      category: 'clothing' as const,
      redirectUrl,
      message: 'Prepaid checkout created. Pro access is extended after NardoPay confirms payment.'
    };
  }

  /** Activate prepaid Pro only for a signed, amount-matched NardoPay payment event. */
  public async handleWebhook(params: { rawBody: string; signatureHeader?: string | string[] | null; payload: any }) {
    if (!nardopayClient.verifyWebhookSignature(params.rawBody, params.signatureHeader)) {
      throw new Error('INVALID_SIGNATURE');
    }

    const payload = params.payload || {};
    const data = payload.data && typeof payload.data === 'object' ? payload.data : payload;
    const metadata = data.metadata || payload.metadata || data.payment?.metadata || {};
    const eventName = String(payload.event_type || payload.type || payload.event || data.event_type || '').toLowerCase();
    const paymentStatus = String(data.payment_status || data.status || data.payment?.status || '').toLowerCase();
    const paidStatuses = ['paid', 'successful', 'succeeded', 'completed', 'success'];
    const confirmed = paidStatuses.includes(paymentStatus)
      || (!paymentStatus && paidStatuses.some(value => eventName.endsWith(value) || eventName.includes(`payment.${value}`)));
    if (!confirmed) return { success: true, ignored: true, reason: 'PAYMENT_NOT_CONFIRMED' };

    const subscriptionId = String(metadata.subscription_id || data.subscription_id || data.payment?.subscription_id || '');
    const linkCode = String(data.link_code || data.payment_link_code || data.link?.link_code || metadata.link_code || '');
    if (!subscriptionId || !linkCode) return { success: true, ignored: true, reason: 'MISSING_PAYMENT_REFERENCE' };

    const { data: subscription, error: subscriptionError } = await serverSupabase
      .from('subscriptions')
      .select('id, shop_id, amount, currency, billing_cycle, status, nardopay_link_code, current_period_end')
      .eq('id', subscriptionId)
      .maybeSingle();
    if (subscriptionError) throw new Error(`SUBSCRIPTION_LOOKUP_FAILED: ${subscriptionError.message}`);
    if (!subscription || subscription.nardopay_link_code !== linkCode || subscription.status !== 'pending') {
      return { success: true, ignored: true, reason: 'PAYMENT_LINK_NOT_PENDING' };
    }

    const paidAmount = Number(data.amount_paid ?? data.amount ?? data.total_amount ?? data.payment?.amount);
    const paidCurrency = String(data.currency || data.payment?.currency || metadata.currency || '').toUpperCase();
    if (!Number.isFinite(paidAmount) || paidAmount !== Number(subscription.amount) || paidCurrency !== String(subscription.currency || 'USD').toUpperCase()) {
      return { success: true, ignored: true, reason: 'PAYMENT_AMOUNT_MISMATCH' };
    }

    const now = new Date();
    const currentEnd = subscription.current_period_end ? new Date(subscription.current_period_end) : null;
    const base = currentEnd && Number.isFinite(currentEnd.getTime()) && currentEnd.getTime() > now.getTime() ? currentEnd : now;
    const nextEnd = new Date(base);
    const proPlan = PLANS_CONFIG.clothing.premium;
    const periodMonths = subscription.billing_cycle === 'yearly' ? proPlan.yearlyPeriodMonths : proPlan.billingPeriodMonths;
    if (!periodMonths) throw new Error('PLAN_PERIOD_CONFIGURATION_MISSING');
    const targetDay = nextEnd.getDate();
    nextEnd.setDate(1);
    nextEnd.setMonth(nextEnd.getMonth() + periodMonths);
    const finalDay = new Date(nextEnd.getFullYear(), nextEnd.getMonth() + 1, 0).getDate();
    nextEnd.setDate(Math.min(targetDay, finalDay));
    const nowIso = now.toISOString();
    const endIso = nextEnd.toISOString();

    const { error: updateShopError } = await serverSupabase
      .from('shops')
      .update({
        plan: 'premium',
        account_status: 'active',
        subscription_status: 'active',
        subscription_ends_at: endIso,
        payment_status: 'paid',
        payment_required: false,
        payment_verification_status: 'approved',
        payment_verified_at: nowIso,
        payment_submitted_at: nowIso,
        payment_reference: linkCode,
        payment_amount: paidAmount,
        payment_currency: paidCurrency,
        product_limit: null,
        updated_at: nowIso
      })
      .eq('id', subscription.shop_id);
    if (updateShopError) throw new Error(`SHOP_ACTIVATION_FAILED: ${updateShopError.message}`);

    const { error: updateSubscriptionError } = await serverSupabase
      .from('subscriptions')
      .update({
        status: 'active',
        current_period_start: nowIso,
        current_period_end: endIso,
        nardopay_link_code: null,
        updated_at: nowIso
      })
      .eq('id', subscription.id)
      .eq('nardopay_link_code', linkCode);
    if (updateSubscriptionError) throw new Error(`SUBSCRIPTION_ACTIVATION_FAILED: ${updateSubscriptionError.message}`);

    return { success: true, activated: true, shopId: subscription.shop_id, currentPeriodEnd: endIso };
  }

  public async getStatus(params: { userId: string; shopId: string }) {
    const { userId, shopId } = params;
    const { data: shop, error: shopError } = await serverSupabase
      .from('shops')
      .select('id, owner_id, plan, account_status, subscription_status, subscription_ends_at, founding_member, page_type, payment_reference, paid_at, payment_verification_status, payment_submitted_at, payment_verified_at, payment_required')
      .eq('id', shopId).maybeSingle();
    if (shopError || !shop) throw new Error('INVALID_SHOP: Shop not found');
    if (shop.owner_id !== userId) throw new Error('UNAUTHORIZED: Shop access denied');

    const { data: subscription } = await serverSupabase
      .from('subscriptions')
      .select('id, plan, status, amount, currency, billing_cycle, current_period_start, current_period_end, grace_period_end, cancelled_at, nardopay_link_code, provider')
      .eq('shop_id', shopId).order('created_at', { ascending: false }).limit(1).maybeSingle();

    const { data: shopPayments, error: shopPaymentsError } = await serverSupabase
      .from('shop_payments')
      .select('*')
      .eq('shop_id', shopId)
      .order('created_at', { ascending: false });
    if (shopPaymentsError) throw new Error(`PAYMENT_HISTORY_LOOKUP_FAILED: ${shopPaymentsError.message}`);
    const latestShopPayment = shopPayments?.[0] || null;

    const isYear2090OrLater = (value: unknown) => {
      if (!value) return false;
      const date = new Date(String(value));
      return Number.isFinite(date.getTime()) && date.getUTCFullYear() >= 2090;
    };
    const lifetime = shop.founding_member === true
      || isYear2090OrLater(subscription?.current_period_end)
      || isYear2090OrLater(shop.subscription_ends_at)
      || (String(latestShopPayment?.plan || '').toLowerCase() === 'lifetime'
        && String(latestShopPayment?.status || '').toLowerCase() === 'paid');

    const activePeriodEnd = subscription?.current_period_end || shop.subscription_ends_at || null;
    const periodEndMs = activePeriodEnd ? new Date(activePeriodEnd).getTime() : 0;
    const isProPlan = ['premium', 'pro'].includes(String(shop.plan || '').toLowerCase());
    const isPaidPeriodActive = lifetime || (isProPlan && shop.account_status === 'active'
      && (!activePeriodEnd || (Number.isFinite(periodEndMs) && periodEndMs > Date.now())));
    const computedStatus = shop.payment_verification_status === 'pending'
      ? 'pending'
      : isPaidPeriodActive
        ? 'active'
        : 'expired';

    return {
      success: true,
      shopId,
      lifetime,
      lifetimePayment: latestShopPayment ? {
        plan: latestShopPayment.plan || null,
        status: latestShopPayment.status || null,
        amount: latestShopPayment.amount ?? null,
        paidAt: latestShopPayment.paid_at || null,
        provider: latestShopPayment.provider || null,
        reference: latestShopPayment.reference || latestShopPayment.payment_reference || latestShopPayment.transaction_reference || null,
      } : null,
      category: resolveServerSellerCategory(shop.page_type),
      plan: isPaidPeriodActive ? 'premium' : 'free',
      status: computedStatus,
      amount: subscription?.amount ?? PLANS_CONFIG.clothing.premium.price,
      currency: subscription?.currency || 'USD',
      billingCycle: subscription?.billing_cycle || 'monthly',
      currentPeriodStart: subscription?.current_period_start || null,
      currentPeriodEnd: activePeriodEnd,
      gracePeriodEnd: subscription?.grace_period_end || null,
      cancelledAt: subscription?.cancelled_at || null,
      nardopayLinkCode: subscription?.nardopay_link_code || null,
      paymentVerificationStatus: shop.payment_verification_status || null,
      paymentSubmittedAt: shop.payment_submitted_at || null,
      paymentVerifiedAt: shop.payment_verified_at || null,
      paymentRequired: !isPaidPeriodActive,
      paymentReference: shop.payment_reference || subscription?.nardopay_link_code || null,
      paymentHistory: (shopPayments || []).map((payment: any) => ({
        id: payment.id,
        plan: payment.plan || null,
        billing_cycle: payment.billing_cycle || null,
        status: payment.status || null,
        amount: payment.amount ?? null,
        paid_at: payment.paid_at || null,
        created_at: payment.created_at || null
      })),
    };
  }


}

export const subscriptionService = new SubscriptionService();
