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

  public async markPaymentSubmitted(params: { userId: string; shopId: string }) {
    const { userId, shopId } = params;
    if (!userId) throw new Error('UNAUTHORIZED: Authentication is required');
    if (!shopId) throw new Error('INVALID_SHOP: shopId is required');

    const { data: shop, error: shopError } = await serverSupabase
      .from('shops')
      .select('id, owner_id, name, page_type, plan, account_status, payment_verification_status, payment_reference')
      .eq('id', shopId)
      .maybeSingle();
    if (shopError || !shop) throw new Error('INVALID_SHOP: Shop not found');
    if (shop.owner_id !== userId) throw new Error('UNAUTHORIZED: You do not own this shop');

    const category = resolveServerSellerCategory(shop.page_type);
    if (category !== 'clothing') throw new Error('UNSUPPORTED_CATEGORY: Clothing payments are currently supported here');
    const { data: activeSub } = await serverSupabase
      .from('subscriptions')
      .select('current_period_end, status')
      .eq('shop_id', shop.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    const paidUntil = activeSub?.current_period_end ? new Date(activeSub.current_period_end).getTime() : 0;
    if (['premium', 'pro'].includes(String(shop.plan || '').toLowerCase())
      && shop.account_status === 'active'
      && activeSub?.status !== 'pending'
      && (!activeSub?.current_period_end || paidUntil > Date.now())) {
      return { success: true, message: 'Your shop already has an active Pro period.' };
    }

    const now = new Date().toISOString();
    const internalReference = `NP-${shop.id.slice(0, 8).toUpperCase()}-${Date.now()}`;
    let { data: existingSubscription, error: existingError } = await serverSupabase
      .from('subscriptions').select('id').eq('shop_id', shop.id).maybeSingle();
    if (existingError) throw new Error(`SUBSCRIPTION_ATTEMPT_FAILED: ${existingError.message}`);
    if (!existingSubscription) {
      const { data: profileSubscription, error: profileSubscriptionError } = await serverSupabase
        .from('subscriptions').select('id').eq('profile_id', userId).maybeSingle();
      if (profileSubscriptionError) throw new Error(`SUBSCRIPTION_ATTEMPT_FAILED: ${profileSubscriptionError.message}`);
      existingSubscription = profileSubscription;
    }

    const subscriptionData = {
      profile_id: userId, owner_id: userId, shop_id: shop.id, category: 'clothing', plan: 'premium',
      billing_cycle: 'monthly', amount: PREMIUM_AMOUNT, currency: 'USD', status: 'pending', provider: 'nardopay',
      nardopay_link_code: null, current_period_start: null, current_period_end: null, updated_at: now
    };

    if (existingSubscription) {
      const { error } = await serverSupabase.from('subscriptions').update(subscriptionData).eq('id', existingSubscription.id);
      if (error) throw new Error(`SUBSCRIPTION_ATTEMPT_FAILED: ${error.message}`);
    } else {
      const { error } = await serverSupabase.from('subscriptions').insert({ ...subscriptionData, created_at: now });
      if (error) throw new Error(`SUBSCRIPTION_ATTEMPT_FAILED: ${error.message}`);
    }

    const { error: shopUpdateError } = await serverSupabase.from('shops').update({
      account_status: 'pending_payment', subscription_status: 'pending', payment_required: true,
      payment_status: 'pending', payment_verification_status: 'pending', payment_submitted_at: now,
      payment_reference: shop.payment_reference || internalReference, payment_amount: PREMIUM_AMOUNT, payment_currency: 'USD',
      product_limit: 0, updated_at: now
    }).eq('id', shop.id);
    if (shopUpdateError) throw new Error(`PAYMENT_STATE_UPDATE_FAILED: ${shopUpdateError.message}`);

    return { success: true, message: 'Payment submitted. Your shop is pending verification.' };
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
    if (subscription.billing_cycle === 'yearly') nextEnd.setFullYear(nextEnd.getFullYear() + 1);
    else nextEnd.setMonth(nextEnd.getMonth() + 1);
    const nowIso = now.toISOString();
    const endIso = nextEnd.toISOString();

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

    return { success: true, activated: true, shopId: subscription.shop_id, currentPeriodEnd: endIso };
  }

  public async redeemPromoCode(params: { userId: string; shopId: string; code: string; accessToken?: string }) {
    const { userId, shopId, code, accessToken } = params;
    if (!userId) throw new Error('UNAUTHORIZED: Authentication is required');
    if (!shopId) throw new Error('INVALID_SHOP: shopId is required');
    if (!code?.trim()) throw new Error('INVALID_PROMO_CODE: Promo code is required');

    // Verify ownership before calling the promo RPC. The RPC also relies on auth.uid(),
    // so it must receive the authenticated user's Supabase JWT rather than the service-role context.
    const { data: shop, error: shopError } = await serverSupabase
      .from('shops')
      .select('id, owner_id, page_type, plan')
      .eq('id', shopId)
      .maybeSingle();

    if (shopError || !shop) throw new Error('INVALID_SHOP: Shop not found');
    if (shop.owner_id !== userId) throw new Error('UNAUTHORIZED: You do not own this shop');

    const category = resolveServerSellerCategory(shop.page_type);
    if (category !== 'clothing') {
      throw new Error('UNSUPPORTED_CATEGORY: Clothing promo codes are currently supported here');
    }

    if (shop.plan === 'premium' || shop.plan === 'pro') {
      throw new Error('ALREADY_PRO: This shop already has Pro access.');
    }

    const userSupabase = getUserSupabaseClient(accessToken);
    const { data, error } = await userSupabase.rpc('redeem_threadzw_promo', {
      p_shop_id: shopId,
      p_code: code.trim().toUpperCase()
    });

    if (error) throw new Error(`PROMO_REDEMPTION_FAILED: ${error.message}`);
    if (!data?.success) throw new Error('PROMO_REDEMPTION_FAILED: Promo code could not be redeemed');
    return data;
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

    const { data: latestShopPayment } = await serverSupabase
      .from('shop_payments')
      .select('*')
      .eq('shop_id', shopId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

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

    const periodEndMs = subscription?.current_period_end ? new Date(subscription.current_period_end).getTime() : 0;
    const isProPlan = ['premium', 'pro'].includes(String(shop.plan || '').toLowerCase());
    const isPaidPeriodActive = isProPlan && shop.account_status === 'active'
      && (!subscription?.current_period_end || periodEndMs > Date.now());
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
      currentPeriodEnd: subscription?.current_period_end || shop.subscription_ends_at || null,
      gracePeriodEnd: subscription?.grace_period_end || null,
      cancelledAt: subscription?.cancelled_at || null,
      nardopayLinkCode: subscription?.nardopay_link_code || null,
      paymentVerificationStatus: shop.payment_verification_status || null,
      paymentSubmittedAt: shop.payment_submitted_at || null,
      paymentVerifiedAt: shop.payment_verified_at || null,
      paymentRequired: !isPaidPeriodActive,
    };
  }


}

export const subscriptionService = new SubscriptionService();
