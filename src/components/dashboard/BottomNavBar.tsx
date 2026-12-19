import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Package, Plus, User } from 'lucide-react';

export const BottomNavBar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const pathname = location.pathname.toLowerCase();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;

    const updateKeyboardVisibility = () => {
      setKeyboardOpen(window.innerHeight - viewport.height > 120);
    };

    updateKeyboardVisibility();
    viewport.addEventListener('resize', updateKeyboardVisibility);
    window.addEventListener('resize', updateKeyboardVisibility);

    return () => {
      viewport.removeEventListener('resize', updateKeyboardVisibility);
      window.removeEventListener('resize', updateKeyboardVisibility);
    };
  }, []);

  const activeTab =
    pathname === '/' || (pathname.endsWith('/') ? pathname.slice(0, -1) : pathname)) === '/dashboard'
      ? 'home'
      : pathname.startsWith('/inventory') || pathname.startsWith('/products')
        ? 'products'
        : pathname.startsWith('/add-product')
          ? 'add-product'
          : pathname.startsWith('/edit-shop') || pathname.startsWith('/account') || pathname.startsWith('/edit-profile')
            ? 'account'
            : 'home';

  const tabs = [
    { id: 'home', label: 'Home', icon: Home, action: () => navigate('/dashboard') },
    { id: 'products', label: 'Products', icon: Package, action: () => navigate('/inventory') },
    { id: 'add-product', label: 'Add', icon: Plus, action: () => navigate('/add-product') },
    { id: 'account', label: 'Account', icon: User, action: () => navigate('/edit-shop') },
  ];

  if (keyboardOpen) return null;

  return (
    <nav aria-label="Main navigation" className="seller-bottom-nav">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;
        const isAddTab = tab.id === 'add-product';

        return (
          <button
            key={tab.id}
            type="button"
            onClick={tab.action}
            id={tab.id === 'home' ? 'nav-tab-home' : tab.id === 'products' ? 'nav-tab-products' : tab.id === 'add-product' ? 'nav-tab-add' : 'nav-tab-account'}
            aria-label={tab.label}
            aria-current={active ? 'page' : undefined}
            className={`seller-bottom-nav-item ${active ? 'is-active' : ''} ${isAddTab ? 'is-add' : ''}`}
          >
            <Icon size={24} strokeWidth={active ? 2.25 : 1.75} aria-hidden="true" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
