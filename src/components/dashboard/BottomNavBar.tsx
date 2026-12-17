import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Package, Plus, User } from 'lucide-react';
export const BottomNavBar: React.FC = () => {
 const navigate = useNavigate(); const location = useLocation(); const pathname = location.pathname.toLowerCase();
 const activeTab = pathname === '/' || pathname.replace(/\/$/, '') === '/dashboard' ? 'home' : pathname.startsWith('/inventory') || pathname.startsWith('/products') ? 'products' : pathname.startsWith('/add-product') ? 'add-product' : pathname.startsWith('/edit-shop') || pathname.startsWith('/account') || pathname.startsWith('/edit-profile') ? 'account' : 'home';
 const tabs = [{id:'home',label:'Home',icon:Home,action:()=>navigate('/dashboard')},{id:'products',label:'Products',icon:Package,action:()=>navigate('/inventory')},{id:'add-product',label:'Add',icon:Plus,action:()=>navigate('/add-product')},{id:'account',label:'Account',icon:User,action:()=>navigate('/edit-shop')}];
 return <nav aria-label="Main navigation" className="seller-bottom-nav fixed bottom-4 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-[390px] -translate-x-1/2 items-center justify-around rounded-full border border-white/80 bg-white/90 px-3 py-2 shadow-[0_10px_36px_rgba(0,0,0,.12)] backdrop-blur-xl">{tabs.map(tab=>{const Icon=tab.icon;const active=activeTab===tab.id;return <button key={tab.id} onClick={tab.action} id={tab.id==='home'?'nav-tab-home':tab.id==='products'?'nav-tab-products':tab.id==='add-product'?'nav-tab-add':'nav-tab-account'} aria-label={tab.label} aria-current={active?'page':undefined} className={`seller-bottom-nav-item ${active?'is-active':''}`}><Icon size={19} strokeWidth={1.8}/><span className="sr-only">{tab.label}</span></button>;})}</nav>;
};
