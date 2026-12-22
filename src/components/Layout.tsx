import React, { useRef, memo } from 'react';
import { NavLink, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Package, 
  Store, 
  BarChart3, 
  Settings,
  User,
  Bell,
  Menu,
  X,
  Plus,
  ArrowUpRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { session, profile, signOut } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

  const navItems = [
    { to: '/dashboard', icon: <LayoutDashboard size={20} />, label: 'Dashboard' },
    { to: '/inventory', icon: <Package size={20} />, label: 'Products' },
    { to: '/edit-shop', icon: <Store size={20} />, label: 'Store' },
    { to: '/analytics', icon: <BarChart3 size={20} />, label: 'Analytics' },
    { to: '/settings', icon: <Settings size={20} />, label: 'Settings' },
  ];

  return (
    <div className="flex min-h-screen bg-[#F4F4F5] text-[#111] font-sans">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-[260px] flex-col sticky top-0 h-screen border-r border-[#E5E5E5] bg-white p-6">
        <div 
          onClick={() => navigate('/')}
          className="mb-12 cursor-pointer flex items-center gap-2 group"
        >
          <img 
            src="https://4htrv9mv32e5k648.public.blob.vercel-storage.com/file_000000009c74724684851106c3e2946c.png" 
            alt="ThreadZW Logo" 
            referrerPolicy="no-referrer"
            className="h-9 w-auto object-contain transition-transform group-hover:scale-105" 
          />
        </div>

        <nav className="flex flex-col gap-1.5">
          {navItems.map((item) => (
            <SidebarNavItem 
              key={item.to} 
              to={item.to} 
              icon={item.icon} 
              label={item.label} 
              isActive={location.pathname === item.to}
            />
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-4">
          {profile?.has_shop && (
            <button 
              onClick={() => window.open(`/shop/@${profile.handle}`, '_blank')}
              className="w-full h-12 bg-[#F4F4F5] border border-[#E5E5E5] rounded-full flex items-center justify-between px-4 text-[12px] font-black uppercase tracking-widest hover:bg-white/5 transition-all group"
            >
              <span>Public Store</span>
              <ArrowUpRight size={14} className="text-[#5E9E48] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </button>
          )}
          
          <button 
            onClick={() => navigate('/add-product')}
            className="w-full h-[52px] bg-[#111] text-white rounded-full flex items-center justify-center gap-2 font-semibold text-[13px] transition-all active:scale-[0.98]"
          >
            <Plus size={18} strokeWidth={3} /> Add Product
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden flex items-center justify-between px-6 h-20 sticky top-0 z-[60] bg-white border-b border-[#E5E5E5]">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/')}>
            <img 
              src="https://4htrv9mv32e5k648.public.blob.vercel-storage.com/file_000000009c74724684851106c3e2946c.png" 
              alt="ThreadZW Logo" 
              referrerPolicy="no-referrer"
              className="h-8 w-auto object-contain" 
            />
          </div>
          
          <div className="flex items-center gap-4">
            <button onClick={() => setIsMobileMenuOpen(true)} className="p-2 text-[#6B6B6B]">
              <Menu size={24} />
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden">
          <div className="max-w-[1200px] mx-auto p-6 md:p-10">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <div className="fixed inset-0 z-[1000] flex justify-end">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="absolute inset-0 bg-black/40"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-[80%] max-w-[300px] h-full bg-white border-l border-[#E5E5E5] p-8 flex flex-col"
            >
              <div className="flex justify-between items-center mb-12">
                <h2 className="text-xl font-bold tracking-tight">Menu</h2>
                <button onClick={() => setIsMobileMenuOpen(false)}>
                  <X size={24} />
                </button>
              </div>

              <div className="space-y-2">
                 {navItems.map((item) => (
                  <button
                    key={item.to}
                    onClick={() => {
                      navigate(item.to);
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-4 p-4 rounded-2xl text-[14px] font-black uppercase tracking-widest italic ${location.pathname === item.to ? 'bg-[#111] text-white' : 'text-[#6B6B6B] hover:bg-[#F4F4F5]'}`}
                  >
                    {item.icon} {item.label}
                  </button>
                ))}
              </div>

              <div className="mt-auto space-y-4">
                <button 
                  onClick={() => signOut()}
                  className="w-full h-14 border border-[#E5E5E5] rounded-full text-[#6B6B6B] font-semibold text-[11px]"
                >
                  Sign Out
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const SidebarNavItem = ({ to, icon, label, isActive }: any) => (
  <NavLink
    to={to}
    className={`flex items-center gap-4 px-4 py-3.5 rounded-full text-[14px] font-semibold transition-all ${isActive ? 'bg-[#111] text-white shadow-lg shadow-[#D7FF00]/10' : 'text-[#6B6B6B] hover:bg-[#F4F4F5] hover:text-white'}`}
  >
    {icon}
    <span>{label}</span>
  </NavLink>
);
