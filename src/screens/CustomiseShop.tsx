import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Palette, Store } from 'lucide-react';
import { useShopContext } from '../context/ShopContext';
import { ThemePickerLauncher } from '../components/dashboard/ThemePickerLauncher';
import { WhyShopWithUsManager } from '../components/dashboard/WhyShopWithUsManager';
import { BottomNavBar } from '../components/dashboard/BottomNavBar';

export const CustomiseShop: React.FC = () => {
  const navigate = useNavigate();
  const { shop } = useShopContext();

  return (
    <div className="min-h-screen bg-[#F8F9FA] pb-28 font-sans text-[#111]">
      <header className="sticky top-0 z-30 mx-auto flex max-w-4xl items-center gap-3 border-b border-zinc-200/70 bg-[#F8F9FA]/95 px-4 py-4 backdrop-blur-md">
        <button type="button" onClick={() => navigate('/dashboard')} aria-label="Back to dashboard" className="rounded-xl p-2 transition hover:bg-zinc-200">
          <ArrowLeft size={20} />
        </button>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#CCFF00] text-black"><Store size={20} /></div>
        <div><h1 className="text-lg font-black tracking-tight">Customise Shop</h1><p className="text-[11px] text-zinc-500">Make your storefront feel like your brand.</p></div>
      </header>

      <main className="seller-tab-content mx-auto max-w-4xl space-y-5 px-4 py-5">
        <section className="rounded-2xl border border-zinc-200/70 bg-white p-5">
          <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[.18em] text-[#85B800]"><Palette size={14} /> Storefront appearance</div>
          <h2 className="mt-2 text-base font-black">Choose your style</h2>
          <p className="mt-1 text-xs leading-relaxed text-zinc-500">Pick a theme that matches your brand. Your choice is saved to your shop.</p>
          <div className="mt-4"><ThemePickerLauncher shop={shop} /></div>
        </section>

        <WhyShopWithUsManager />
      </main>
      <BottomNavBar />
    </div>
  );
};
