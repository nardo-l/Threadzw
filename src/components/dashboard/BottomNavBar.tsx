import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Package, PlusSquare } from 'lucide-react';
import { useShopContext } from '../../context/ShopContext';
import { fetchNotifications } from '../../services/notificationService';

export const BottomNavBar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const pathname = location.pathname.toLowerCase().replace(/\/$/, '') || '/';
  const { shop } = useShopContext();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const updateKeyboardVisibility = () => setKeyboardOpen(window.innerHeight - viewport.height > 120);
    updateKeyboardVisibility();
    viewport.addEventListener('resize', updateKeyboardVisibility);
    window.addEventListener('resize', updateKeyboardVisibility);
    return () => {
      viewport.removeEventListener('resize', updateKeyboardVisibility);
      window.removeEventListener('resize', updateKeyboardVisibility);
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    const refresh = async () => {
      try {
        const data = await fetchNotifications();
        if (mounted) setHasUnread(Number(data.unreadCount ?? (data.notifications || []).filter((item: any) => !item.read).length) > 0);
      } catch {
        // Keep the last known notification state during transient failures.
      }
    };
    void refresh();
    const interval = window.setInterval(refresh, 30000);
    return () => { mounted = false; window.clearInterval(interval); };
  }, []);

  const activeTab =
    pathname === '/' || pathname === '/dashboard' ? 'home'
      : pathname.startsWith('/inventory') || pathname.startsWith('/products') ? 'products'
      : pathname.startsWith('/add-product') ? 'add-product'
      : pathname.startsWith('/edit-shop') || pathname.startsWith('/account') || pathname.startsWith('/edit-profile') || pathname.startsWith('/settings') || pathname.startsWith('/customise-shop') ? 'account'
      : 'home';

  const tabs = [
    { id: 'home', label: 'Home', icon: Home, action: () => navigate('/dashboard') },
    { id: 'products', label: 'Products', icon: Package, action: () => navigate('/inventory') },
    { id: 'add-product', label: 'Add product', icon: PlusSquare, action: () => navigate('/add-product') },
    { id: 'account', label: 'Account', icon: null, action: () => navigate('/edit-shop') },
  ];
  const activeIndex = Math.max(0, tabs.findIndex(tab => tab.id === activeTab));
  const initials = String(shop?.name || shop?.shop_name || shop?.title || 'Shop')
    .trim().split(/\s+/).slice(0, 2).map((part: string) => part.charAt(0)).join('').toUpperCase() || 'S';

  if (keyboardOpen) return null;

  return (
    <nav aria-label="Main navigation" className="seller-bottom-nav" style={{ '--nav-active-index': activeIndex } as React.CSSProperties}>
      <span className="seller-bottom-nav-highlight" aria-hidden="true" />
      {tabs.map((tab, index) => {
        const active = activeIndex === index;
        const isAccount = tab.id === 'account';
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={tab.action}
            id={tab.id === 'home' ? 'nav-tab-home' : tab.id === 'products' ? 'nav-tab-products' : tab.id === 'add-product' ? 'nav-tab-add' : 'nav-tab-account'}
            aria-label={tab.label}
            aria-current={active ? 'page' : undefined}
            className={`seller-bottom-nav-item ${active ? 'is-active' : ''}`}
          >
            {isAccount ? (
              <span className={`seller-bottom-nav-avatar ${active ? 'is-active' : ''}`}>
                {shop?.logo_url ? <img src={shop.logo_url} alt="" /> : <span className="seller-bottom-nav-initials">{initials}</span>}
                {hasUnread && <span className="seller-bottom-nav-unread" aria-hidden="true" />}
              </span>
            ) : Icon ? <Icon size={26} strokeWidth={active ? 2.25 : 1.75} aria-hidden="true" /> : null}
          </button>
        );
      })}
    </nav>
  );
};
