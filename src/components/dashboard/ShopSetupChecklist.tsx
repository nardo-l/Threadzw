import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Circle, X, LockKeyhole, Package, Share2, Bell, Loader2 } from 'lucide-react';
import { Shop } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'sonner';
import {
  hasActivePushSubscription,
  subscribeToPushNotifications,
  watchNotificationPermission,
} from '../../services/pushNotificationService';
import { saveNotificationPreferences } from '../../services/notificationService';
import { withTimeout } from '../../lib/withTimeout';

interface ShopSetupChecklistProps {
  shop: Shop | null;
  productsCount: number;
  isShopPaidAndActive?: boolean;
}

export const ShopSetupChecklist: React.FC<ShopSetupChecklistProps> = ({ shop, productsCount }) => {
  const navigate = useNavigate();
  const { user, updateProfile } = useAuth();
  const [shared, setShared] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [storageLoaded, setStorageLoaded] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const pushSyncingRef = useRef(false);

  const isAdminCreatedAccount = Boolean(user?.email?.toLowerCase().endsWith('@threadzw.app'));
  const passwordDone = user?.user_metadata?.must_change_password !== true;

  useEffect(() => {
    setStorageLoaded(false);
    if (!shop?.id) return;
    setShared(localStorage.getItem(`threadzw_shop_shared_${shop.id}`) === 'true');
    setDismissed(localStorage.getItem(`threadzw_get_shop_ready_dismissed_${shop.id}`) === 'true');
    setStorageLoaded(true);
  }, [shop?.id]);

  useEffect(() => {
    let active = true;
    if (!user?.id) return;
    hasActivePushSubscription()
      .then((subscribed) => { if (active) setPushSubscribed(subscribed); })
      .catch(() => { if (active) setPushSubscribed(false); });

    // Android Chrome can leave its non-blocking permission prompt pending.
    // Keep the original notification flow's permission watcher so the step
    // completes automatically if the seller grants permission afterwards.
    let stopWatching: (() => void) | undefined;
    void watchNotificationPermission(async () => {
      if (!active || pushSyncingRef.current) return;
      await finishPushSetup(false);
    }).then((cleanup) => {
      if (!active) cleanup();
      else stopWatching = cleanup;
    });

    return () => {
      active = false;
      stopWatching?.();
    };
  }, [user?.id]);

  const tasks = useMemo(() => {
    const items = [];
    if (isAdminCreatedAccount) {
      items.push({
        id: 'password',
        title: 'Change your temporary password',
        done: passwordDone,
        icon: LockKeyhole,
        action: () => navigate('/settings#change-password'),
      });
    }
    items.push(
      {
        id: 'product',
        title: 'Add your first product',
        done: productsCount > 0,
        icon: Package,
        action: () => navigate(shop?.page_type === 'vehicles' ? '/add-vehicle' : '/add-product'),
      },
      {
        id: 'share',
        title: 'Share your store link',
        done: shared,
        icon: Share2,
        action: () => { void handleShare(); },
      },
      {
        id: 'alerts',
        title: 'Turn on order alerts',
        done: pushSubscribed,
        icon: Bell,
        action: () => { void handleEnablePush(); },
      },
    );
    return items;
  }, [isAdminCreatedAccount, passwordDone, productsCount, shared, pushSubscribed, navigate, shop?.page_type, shop?.id, shop?.slug, shop?.name, updateProfile]);

  const completed = tasks.filter((task) => task.done).length;
  const total = 4;
  const allVisibleStepsDone = tasks.length > 0 && tasks.every((task) => task.done);

  async function handleShare() {
    if (!shop?.id) return;
    const slugOrId = shop.slug ? shop.slug.trim() : shop.id.trim();
    const url = `${window.location.origin}/shop/${slugOrId}`;
    // The first tap completes this step even if the native share sheet is
    // dismissed by the seller.
    localStorage.setItem(`threadzw_shop_shared_${shop.id}`, 'true');
    setShared(true);
    try {
      if (navigator.share) {
        await navigator.share({ title: shop.name || 'My ThreadZW shop', url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        toast.success('Store link copied to clipboard.');
      } else {
        const field = document.createElement('textarea');
        field.value = url;
        field.setAttribute('readonly', '');
        field.style.position = 'absolute';
        field.style.left = '-9999px';
        document.body.appendChild(field);
        field.select();
        const copied = document.execCommand('copy');
        field.remove();
        if (!copied) throw new Error('Clipboard unavailable');
        toast.success('Store link copied to clipboard.');
      }
    } catch (error: any) {
      if (error?.name !== 'AbortError') toast.info('Your store link is ready to share from your browser.');
    }
  }

  async function finishPushSetup(showSuccessToast: boolean) {
    if (!user?.id || pushSyncingRef.current) return false;
    pushSyncingRef.current = true;
    try {
      const subscription = await withTimeout(subscribeToPushNotifications(), 30000, 'SHOP_READY_PUSH_SUBSCRIBE');
      if (!subscription) throw new Error('Push subscription was not created.');
      await withTimeout(saveNotificationPreferences({ push_enabled: true }), 5000, 'SHOP_READY_PUSH_PREFERENCES');
      const profileResult = await withTimeout(updateProfile({ notifications_prompted: true }), 5000, 'SHOP_READY_PUSH_PROFILE');
      if (profileResult?.error) throw profileResult.error;
      setPushSubscribed(true);
      if (showSuccessToast) toast.success('Order alerts enabled on this device.');
      return true;
    } catch (error: any) {
      console.error('Order alert setup failed:', error);
      if (showSuccessToast) {
        if (error?.message?.includes('TIMEOUT')) {
          toast.info('Notification setup took too long. Please try again.');
        } else if (error?.message?.includes('NOTIFICATION_PERMISSION_PENDING')) {
          toast.info('Chrome left the notification choice open. Allow notifications in the browser prompt or Chrome Site Controls; this step will complete automatically.');
        } else if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
          toast.info('Notifications are blocked in this browser. Enable them in browser settings.');
        } else {
          toast.info('Order alerts could not be enabled yet. Please try again.');
        }
      }
      return false;
    } finally {
      pushSyncingRef.current = false;
    }
  }

  async function handleEnablePush() {
    if (pushBusy || pushSubscribed) return;
    if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      toast.info('This browser does not support push notifications.');
      return;
    }
    if (Notification.permission === 'denied') {
      toast.info('Notifications are blocked. Enable them in your browser settings, then try again.');
      return;
    }

    setPushBusy(true);
    await finishPushSetup(true);
    setPushBusy(false);
  }

  function handleDismiss() {
    if (!shop?.id) return;
    localStorage.setItem(`threadzw_get_shop_ready_dismissed_${shop.id}`, 'true');
    setDismissed(true);
  }

  if (!shop || !storageLoaded || dismissed || allVisibleStepsDone) return null;

  return (
    <section aria-label="Get your shop ready" className="w-full rounded-[22px] border border-[#E8EEE6] bg-white p-4 shadow-[0_8px_24px_rgba(20,35,18,0.06)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#151915]">Get your shop ready</h2>
          <p className="mt-1 text-[12px] text-[#858B83]">{completed} of {total} done</p>
        </div>
        <button type="button" onClick={handleDismiss} aria-label="Dismiss setup card" className="shrink-0 rounded-full p-2 text-[#8B9189] transition hover:bg-[#F3F6F1] hover:text-[#202820]">
          <X size={17} />
        </button>
      </div>
      <div className="mt-3 h-[5px] w-full overflow-hidden rounded-full bg-[#EEF2EB]">
        <div className="h-full rounded-full bg-[#78A95B] transition-[width] duration-300" style={{ width: `${Math.round((completed / total) * 100)}%` }} />
      </div>
      <div className="mt-3 space-y-1">
        {tasks.map((task) => {
          const Icon = task.icon;
          return (
            <button key={task.id} type="button" onClick={task.action} disabled={task.id === 'alerts' && pushBusy} className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-[#F7F9F6] disabled:opacity-70">
              <span className={`flex h-[25px] w-[25px] shrink-0 items-center justify-center rounded-full border ${task.done ? 'border-[#78A95B] bg-[#78A95B] text-white' : 'border-[#D6DED2] bg-white text-[#8A9586]'}`}>
                {task.done ? <Check size={14} strokeWidth={2.8} /> : task.id === 'alerts' && pushBusy ? <Loader2 size={13} className="animate-spin" /> : <Circle size={13} strokeWidth={1.8} />}
              </span>
              <span className={`min-w-0 flex-1 text-[13px] font-medium ${task.done ? 'text-[#7B8478]' : 'text-[#222820]'}`}>{task.title}</span>
              <Icon size={16} className="shrink-0 text-[#9AA397]" />
            </button>
          );
        })}
      </div>
    </section>
  );
};
