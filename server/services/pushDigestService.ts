import { sendPushToProfile } from './pushService.js';
import { createNotification } from './notificationService.js';

export async function sendDailyDigestToAll(supabase: any) {
  try {
    // 1. Get all unique profile_ids from push_subscriptions
    const { data: subs, error: subsError } = await supabase
      .from('push_subscriptions')
      .select('profile_id');

    if (subsError || !subs || subs.length === 0) {
      console.log('No push subscriptions found for daily digest.');
      return { success: true, sentCount: 0 };
    }

    const uniqueProfileIds = Array.from(new Set(subs.map((s: any) => s.profile_id)));
    
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();

    let sentCount = 0;

    for (const rawProfileId of uniqueProfileIds) {
      const profileId = rawProfileId as string;
      if (!profileId) continue;

      // Find shops owned by this profile
      const { data: shops } = await supabase
        .from('shops')
        .select('id')
        .eq('owner_id', profileId);

      const shopIds = (shops || []).map((s: any) => s.id);
      
      let interestCount = 0;
      let visitCount = 0;

      if (shopIds.length > 0) {
        const { count: interestEvents } = await supabase
          .from('shop_analytics')
          .select('*', { count: 'exact', head: true })
          .in('shop_id', shopIds)
          .in('event_type', ['whatsapp_click', 'visit_shop_click', 'map_open'])
          .gte('created_at', startOfDay);
        interestCount = interestEvents || 0;

        const { count: visitEvents } = await supabase
          .from('shop_analytics')
          .select('*', { count: 'exact', head: true })
          .in('shop_id', shopIds)
          .in('event_type', ['shop_visit', 'shop_view'])
          .gte('created_at', startOfDay);
        visitCount = visitEvents || 0;
      }

      // Skip sending daily review to profiles with zero activity for the day, but still check expiry reminders below!
      if (interestCount > 0 || visitCount > 0) {
        const payload = {
          title: "Your daily shop review",
          body: `You had ${interestCount} customer interests and ${visitCount} shop visits today`,
          data: { url: "/dashboard" }
        };

        await sendPushToProfile(supabase, profileId, payload);
        await createNotification(profileId, {
          type: 'daily_summary',
          title: 'Daily shop summary',
          body: `You had ${interestCount} customer interests and ${visitCount} shop visits today.`,
          target_url: '/analytics'
        });
        sentCount++;
      }
    }

    console.log(`Daily digest push sent to ${sentCount} active profiles.`);
    return { success: true, sentCount };
  } catch (err: any) {
    console.error('Error running daily digest push:', err);
    throw err;
  }
}
