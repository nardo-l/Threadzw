import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownUp, Copy, Edit2, Eye, Lock, MoreHorizontal, Package, Plus, Search, Share2, ShoppingBag, Trash2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';
import { BottomNavBar } from '../components/dashboard/BottomNavBar';
import { UpgradePromptModal } from '../components/plans/UpgradePromptModal';
import { getProductImages } from '../lib/productImages';
import { getAbsoluteShopUrl } from '../utils/shopUrl';
import { canAddProduct, getProductLimit, isPro } from '../lib/plans';
import { useShop } from '../hooks/useShop';
import { SellerSwitch } from '../components/SellerSwitch';
import { VehicleInventoryView } from '../components/vehicles/VehicleInventoryView';

type Product = {
  id: string; shop_id: string; name: string; price: number; description?: string | null; category?: string | null;
  images?: unknown; image_url?: string | null; sizes?: any[]; total_stock?: number | null; stock?: number | null;
  is_available?: boolean | null; is_published?: boolean | null; status?: string | null; featured?: boolean | null;
  is_featured?: boolean | null; created_at?: string;
};
type Tab = 'all' | 'active' | 'draft' | 'sold_out';
type SortMode = 'newest' | 'price_desc' | 'price_asc' | 'name';
const PAGE_SIZE = 20;

interface ProductCardProps {
  product: Product;
  hiddenByPlan: boolean;
  onEdit: (id: string) => void;
  onMenu: (product: Product) => void;
  onAvailability: (product: Product, next: boolean) => void;
}
const ProductCard = memo(({ product, hiddenByPlan, onEdit, onMenu, onAvailability }: ProductCardProps) => {
  const images = getProductImages(product);
  const draft = product.is_published === false || product.status === 'paused' || product.status === 'draft';
  const soldOut = !draft && (product.status === 'sold_out' || Number(product.total_stock ?? product.stock ?? 0) === 0);
  const label = hiddenByPlan ? 'Hidden by plan' : soldOut ? 'Sold out' : draft ? 'Draft' : 'Active';
  const tone = hiddenByPlan ? 'bg-[#FFF3D7] text-[#946B17]' : soldOut ? 'bg-[#FDECEC] text-[#B34A4A]' : draft ? 'bg-[#F1F2F4] text-[#626B78]' : 'bg-[#EAF5E7] text-[#397A31]';
  const stock = Number(product.total_stock ?? product.stock ?? 0);
  return (
    <article className="overflow-hidden rounded-[22px] border border-[#EAEAEA] bg-white p-2.5 shadow-[0_5px_20px_rgba(17,17,17,.04)]">
      <button type="button" onClick={() => onEdit(product.id)} className="block w-full text-left">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[15px] bg-[#F1F2F3]">
          {images[0] ? <img src={images[0]} alt={product.name} loading="lazy" width="320" height="400" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-[#A3A3A3]"><Package size={30} /></div>}
          <span className={`absolute left-2 top-2 rounded-full px-2.5 py-1 text-[10px] font-semibold ${tone}`}>{label}</span>
        </div>
        <div className="px-1 pt-3">
          <h3 className="line-clamp-2 min-h-[38px] text-[14px] font-semibold leading-[1.35] text-[#111]">{product.name}</h3>
          <div className="mt-2 flex items-baseline justify-between gap-2"><span className="text-[16px] font-semibold text-[#111]">${Number(product.price || 0).toFixed(2)}</span><span className="text-[10px] text-[#6B6B6B]">{stock} in stock</span></div>
        </div>
      </button>
      <div className="mt-3 flex items-center justify-between border-t border-[#F0F0F0] pt-2">
        <div className="flex min-w-0 items-center gap-1.5"><span className="text-[10px] text-[#6B6B6B]">In stock</span><SellerSwitch checked={product.is_available !== false} onChange={next => onAvailability(product, next)} label={`In stock for ${product.name}`} /></div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onEdit(product.id)} aria-label="Edit product" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F4F5] text-[#111]"><Edit2 size={15} /></button>
          <button type="button" onClick={() => onMenu(product)} aria-label="More product actions" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F4F5] text-[#111]"><MoreHorizontal size={17} /></button>
        </div>
      </div>
    </article>
  );
});
ProductCard.displayName = 'ProductCard';

export const Inventory: React.FC = () => {
  const navigate = useNavigate();
  const { shop } = useShop();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [sort, setSort] = useState<SortMode>('newest');
  const [sortOpen, setSortOpen] = useState(false);
  const [menuProduct, setMenuProduct] = useState<Product | null>(null);
  const [deleteProduct, setDeleteProduct] = useState<Product | null>(null);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const sentinel = useRef<HTMLDivElement>(null);
  const pendingDeletes = useRef<Map<string, number>>(new Map());
  const pageRef = useRef(0);
  const limit = getProductLimit(shop);
  const pro = isPro(shop);

  const loadPage = useCallback(async (reset = false) => {
    if (!shop?.id || (!reset && (loadingMore || !hasMore))) return;
    if (reset) { setLoading(true); pageRef.current = 0; setHasMore(true); }
    else setLoadingMore(true);
    try {
      let query = supabase.from('products').select('*', { count: 'exact' }).eq('shop_id', shop.id).order('featured', { ascending: false }).order('created_at', { ascending: false });
      if (search.trim()) query = query.ilike('name', `%${search.trim()}%`);
      const start = reset ? 0 : pageRef.current * PAGE_SIZE;
      const { data, error, count } = await query.range(start, start + PAGE_SIZE - 1);
      if (error) throw error;
      const rows = (data || []) as Product[];
      setProducts(previous => reset ? rows : [...previous, ...rows]);
      if (reset && typeof count === 'number') {
        setTotalCount(count);
        const { count: publishedCount } = await supabase.from('products')
          .select('id', { count: 'exact', head: true })
          .eq('shop_id', shop.id)
          .eq('is_published', true);
        setActiveCount(publishedCount ?? rows.filter(item => item.is_published !== false && item.status !== 'paused').length);
      }
      pageRef.current = reset ? 1 : pageRef.current + 1;
      setHasMore(rows.length === PAGE_SIZE);
    } catch (error) {
      console.error('[PRODUCTS] Load failed:', error);
      toast.error('Could not load your products. Please try again.');
    } finally { setLoading(false); setLoadingMore(false); }
  }, [shop?.id, search, loadingMore, hasMore]);

  useEffect(() => { if (shop?.id) void loadPage(true); }, [shop?.id, search]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasMore || loading || loadingMore) return;
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) void loadPage(false); }, { rootMargin: '500px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [loadPage, hasMore, loading, loadingMore]);

  const hiddenProductIds = useMemo(() => {
    if (pro || limit === null) return new Set<string>();
    const published = products.filter(product => product.is_published !== false && !['paused', 'draft'].includes(String(product.status || '').toLowerCase()));
    const ranked = [...published].sort((a, b) => {
      const featuredA = Boolean(a.featured ?? a.is_featured);
      const featuredB = Boolean(b.featured ?? b.is_featured);
      if (featuredA !== featuredB) return Number(featuredB) - Number(featuredA);
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });
    return new Set(ranked.slice(limit).map(product => product.id));
  }, [products, pro, limit]);

  const visibleProducts = useMemo(() => {
    let result = products.filter(product => {
      const draft = product.is_published === false || product.status === 'paused' || product.status === 'draft';
      const sold = !draft && (product.status === 'sold_out' || Number(product.total_stock ?? product.stock ?? 0) === 0);
      if (tab === 'active') return !sold && !draft;
      if (tab === 'draft') return draft;
      if (tab === 'sold_out') return sold;
      return true;
    });
    if (sort === 'newest') result = [...result].sort((a,b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
    if (sort === 'price_desc') result = [...result].sort((a,b) => Number(b.price)-Number(a.price));
    if (sort === 'price_asc') result = [...result].sort((a,b) => Number(a.price)-Number(b.price));
    if (sort === 'name') result = [...result].sort((a,b) => a.name.localeCompare(b.name));
    return result;
  }, [products, tab, sort]);

  const openAdd = async () => {
    if (!pro && limit !== null && activeCount >= limit) { setShowUpgrade(true); return; }
    navigate('/add-product');
  };

  const updateProduct = useCallback(async (product: Product, patch: Partial<Product>, undoLabel: string) => {
    const previous = product;
    const previousPatch: Record<string, any> = {};
    Object.keys(patch).forEach(key => { previousPatch[key] = (previous as any)[key]; });
    setProducts(current => current.map(item => item.id === product.id ? { ...item, ...patch } : item));
    if (Object.prototype.hasOwnProperty.call(patch, 'is_published')) {
      setActiveCount(value => Math.max(0, value + (patch.is_published ? 1 : -1)));
    }
    try {
      const { error } = await supabase.from('products').update(patch).eq('id', product.id).eq('shop_id', shop?.id);
      if (error) throw error;
      toast(undoLabel, { action: { label: 'Undo', onClick: async () => {
        setProducts(current => current.map(item => item.id === previous.id ? previous : item));
        const { error: undoError } = await supabase.from('products').update(previousPatch).eq('id', previous.id).eq('shop_id', shop?.id);
        if (Object.prototype.hasOwnProperty.call(patch, 'is_published')) setActiveCount(value => Math.max(0, value + (previous.is_published !== false ? 1 : -1)));
        if (undoError) toast.error('Could not undo that change.');
      } } });
    } catch (error) {
      setProducts(current => current.map(item => item.id === previous.id ? previous : item));
      if (Object.prototype.hasOwnProperty.call(patch, 'is_published')) setActiveCount(value => Math.max(0, value + (previous.is_published ? 1 : -1)));
      console.error('[PRODUCTS] Update failed:', error);
      toast.error('Could not update this product.');
    }
  }, [shop?.id]);

  const handleEdit = useCallback((id: string) => navigate(`/edit-product/${id}`), [navigate]);
  const handleAvailability = useCallback((product: Product, next: boolean) => {
    void updateProduct(product, { is_available: next }, next ? 'Product marked in stock.' : 'Product marked out of stock.');
  }, [updateProduct]);

  const duplicateProduct = async (product: Product) => {
    if (!shop?.id) return;
    const check = canAddProduct(shop, activeCount);
    if (product.is_published !== false && !check.allowed) { setMenuProduct(null); setShowUpgrade(true); return; }
    const images = getProductImages(product);
    const temporaryId = `optimistic-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimistic: Product = {
      ...product,
      id: temporaryId,
      shop_id: shop.id,
      name: `${product.name} copy`,
      created_at: new Date().toISOString()
    };
    setProducts(current => [optimistic, ...current]);
    setTotalCount(value => value + 1);
    if (optimistic.is_published !== false) setActiveCount(value => value + 1);
    setMenuProduct(null);
    try {
      const { data, error } = await supabase.from('products').insert({
        shop_id: shop.id, name: optimistic.name, price: product.price, description: product.description || null,
        category: product.category || null, sizes: product.sizes || [], colours: (product as any).colours || [],
        images, image_url: images[0] || null, stock: product.stock ?? product.total_stock ?? 0,
        total_stock: product.total_stock ?? product.stock ?? 0, is_available: product.is_available ?? true,
        is_published: product.is_published ?? true, status: product.status || 'active',
        featured: product.featured ?? product.is_featured ?? false
      }).select('*').single();
      if (error) throw error;
      setProducts(current => current.map(item => item.id === temporaryId ? data as Product : item));
      toast.success('Product duplicated.');
    } catch (error) {
      setProducts(current => current.filter(item => item.id !== temporaryId));
      setTotalCount(value => Math.max(0, value - 1));
      if (optimistic.is_published !== false) setActiveCount(value => Math.max(0, value - 1));
      console.error(error);
      toast.error('Could not duplicate this product.');
    }
  };

  const productUrl = (product: Product) => `${getAbsoluteShopUrl(shop?.slug, shop?.id)}?page=product&productId=${encodeURIComponent(product.id)}`;
  const shareProduct = async (product: Product) => {
    const url = productUrl(product);
    try {
      if (navigator.share) await navigator.share({ title: product.name, url });
      else { await navigator.clipboard.writeText(url); toast.success('Product link copied.'); }
    } catch (error: any) {
      if (error?.name !== 'AbortError') {
        try { await navigator.clipboard.writeText(url); toast.success('Product link copied.'); }
        catch { toast.error('Could not share this product.'); }
      }
    }
    setMenuProduct(null);
  };

  const scheduleDelete = (product: Product) => {
    setDeleteProduct(null);
    setMenuProduct(null);
    setProducts(current => current.filter(item => item.id !== product.id));
    setTotalCount(value => Math.max(0, value - 1));
    if (product.is_published !== false) setActiveCount(value => Math.max(0, value - 1));
    const timer = window.setTimeout(async () => {
      pendingDeletes.current.delete(product.id);
      const { error } = await supabase.from('products').delete().eq('id', product.id).eq('shop_id', shop?.id);
      if (error) { setProducts(current => [product, ...current]); setTotalCount(value => value + 1); if (product.is_published !== false) setActiveCount(value => value + 1); toast.error('Could not delete this product.'); }
    }, 5000);
    pendingDeletes.current.set(product.id, timer);
    toast('Product deleted.', { action: { label: 'Undo', onClick: () => {
      const pending = pendingDeletes.current.get(product.id);
      if (pending) window.clearTimeout(pending);
      pendingDeletes.current.delete(product.id);
      setProducts(current => [product, ...current]);
      setTotalCount(value => value + 1);
      if (product.is_published !== false) setActiveCount(value => value + 1);
    } } });
  };

  const tabs = [
    { id: 'all' as Tab, label: 'All', count: totalCount },
    { id: 'active' as Tab, label: 'Active', count: products.filter(p => p.is_published !== false && !['paused','draft','sold_out'].includes(String(p.status)) && Number(p.total_stock ?? p.stock ?? 0) > 0).length },
    { id: 'draft' as Tab, label: 'Drafts', count: products.filter(p => p.is_published === false || ['paused','draft'].includes(String(p.status))).length },
    { id: 'sold_out' as Tab, label: 'Sold out', count: products.filter(p => p.is_published !== false && !['paused','draft'].includes(String(p.status)) && (p.status === 'sold_out' || Number(p.total_stock ?? p.stock ?? 0) === 0)).length },
  ];

  return (
    <div className="seller-products-page min-h-screen bg-[#F4F4F5] pb-[calc(96px+env(safe-area-inset-bottom))] text-[#111]">
      {shop?.page_type === 'vehicles' ? <VehicleInventoryView shop={shop} /> : <main className="mx-auto max-w-5xl space-y-5 px-4 pb-8 pt-6">
        <header>
          <div className="flex items-center justify-between"><h1 className="text-[28px] font-bold tracking-[-.04em] text-[#111]">Products</h1><button type="button" onClick={openAdd} className="flex h-[52px] items-center gap-2 rounded-full bg-[#111] px-4 text-[12px] font-semibold text-white">{!pro && limit !== null && activeCount >= limit ? <Lock size={14} /> : <Plus size={15} />}Add product</button></div>
          <div className="mt-3">
            {pro ? <p className="text-[13px] text-[#6B6B6B]">{totalCount} products</p> : <div><div className="flex items-center justify-between"><p className="text-[13px] text-[#6B6B6B]">{activeCount} of {limit} free products</p><button type="button" onClick={() => setShowUpgrade(true)} className="text-[12px] font-semibold text-[#5E9E48]">Upgrade</button></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E5E5E5]"><div className="h-full rounded-full bg-[#5E9E48]" style={{ width: `${limit ? Math.min(100, activeCount / limit * 100) : 0}%` }} /></div></div>}
          </div>
        </header>

        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1"><Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#858585]" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search products" className="seller-field h-[52px] w-full rounded-[14px] border border-[#E5E5E5] bg-white pl-10 pr-3 text-[13px] text-[#111] outline-none placeholder:text-[#A3A3A3]" /></div>
          <div className="relative"><button type="button" onClick={() => setSortOpen(value => !value)} aria-label="Sort products" className="flex h-[52px] w-[52px] items-center justify-center rounded-[14px] border border-[#E5E5E5] bg-white"><ArrowDownUp size={17} /></button>{sortOpen && <div className="absolute right-0 top-12 z-30 w-48 rounded-[16px] border border-[#E5E5E5] bg-white p-1.5 shadow-lg">{([{value:'newest',label:'Newest'},{value:'price_desc',label:'Price high to low'},{value:'price_asc',label:'Price low to high'},{value:'name',label:'Name'}] as const).map(option => <button key={option.value} type="button" onClick={() => {setSort(option.value);setSortOpen(false);}} className={`block w-full rounded-xl px-3 py-2.5 text-left text-[12px] ${sort===option.value?'bg-[#F4F4F5] font-semibold':'text-[#555]'}`}>{option.label}</button>)}</div>}</div>
        </div>

        <div className="no-scrollbar flex w-full gap-1 overflow-x-auto rounded-full bg-[#E9E9EB] p-1">
          {tabs.map(item => <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full px-3 py-2.5 text-[11px] font-semibold ${tab===item.id?'bg-[#111] text-white':'text-[#6B6B6B]'}`}>{item.label}<span className={tab===item.id?'text-white/75':'text-[#929292]'}>{item.count}</span></button>)}
        </div>

        {loading ? <div className="grid grid-cols-2 gap-3">{Array.from({length:6}).map((_,index)=><div key={index} className="animate-pulse rounded-[22px] bg-white p-2.5"><div className="aspect-[4/5] rounded-[15px] bg-[#E8E8E8]" /><div className="mt-3 h-3 w-3/4 rounded bg-[#E8E8E8]" /><div className="mt-2 h-3 w-1/2 rounded bg-[#E8E8E8]" /></div>)}</div>
        : visibleProducts.length === 0 ? <div className="rounded-[22px] bg-white px-6 py-14 text-center shadow-[0_5px_20px_rgba(17,17,17,.035)]"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF5EA] text-[#5E9E48]"><ShoppingBag size={25} /></span><h2 className="mt-4 text-[17px] font-semibold">No products yet</h2><p className="mt-1 text-[13px] text-[#6B6B6B]">Adding one takes about 30 seconds</p><button type="button" onClick={openAdd} className="mt-5 h-12 rounded-full bg-[#111] px-6 text-[13px] font-semibold text-white">Add your first product</button></div>
        : <div className="grid grid-cols-2 gap-3">{visibleProducts.map(product => {
          const hiddenByPlan = hiddenProductIds.has(product.id) || String(product.status || '').toLowerCase() === 'hidden_by_plan';
          return <ProductCard key={product.id} product={product} hiddenByPlan={hiddenByPlan} onEdit={handleEdit} onMenu={setMenuProduct} onAvailability={handleAvailability} />;
        })}</div>}
        <div ref={sentinel} className="h-4" />
        {loadingMore && <div className="py-3 text-center text-[12px] text-[#6B6B6B]">Loading more products…</div>}
      </main>}

      {menuProduct && <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/40 p-3 sm:items-center"><div className="w-full max-w-sm rounded-[24px] bg-white p-4 pb-6"><div className="mb-3 flex items-center justify-between"><h2 className="text-[16px] font-semibold">{menuProduct.name}</h2><button type="button" onClick={() => setMenuProduct(null)} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F4F5]"><X size={17} /></button></div>
        <div className="grid gap-1">
          <button type="button" onClick={() => void duplicateProduct(menuProduct)} className="flex h-11 items-center gap-3 rounded-xl px-3 text-left text-[13px]"><Copy size={16} />Duplicate</button>
          <button type="button" onClick={() => {const sold = menuProduct.status==='sold_out'; void updateProduct(menuProduct,{status:sold?'active':'sold_out',is_available:sold},sold?'Product back in stock.':'Product marked as sold out.');setMenuProduct(null);}} className="flex h-11 items-center gap-3 rounded-xl px-3 text-left text-[13px]"><Package size={16} />{menuProduct.status==='sold_out' || Number(menuProduct.total_stock ?? menuProduct.stock ?? 0) === 0 ? 'Back in stock':'Mark as sold out'}</button>
          <button type="button" onClick={() => void shareProduct(menuProduct)} className="flex h-11 items-center gap-3 rounded-xl px-3 text-left text-[13px]"><Share2 size={16} />Share product</button>
          <button type="button" onClick={() => {const show = menuProduct.is_published === false; const nextStatus = show ? (menuProduct.status === 'sold_out' ? 'sold_out' : 'active') : 'paused'; void updateProduct(menuProduct,{is_published:show,status:nextStatus},show?'Product shown in your store.':'Product hidden from your store.');setMenuProduct(null);}} className="flex h-11 items-center gap-3 rounded-xl px-3 text-left text-[13px]"><Eye size={16} />{menuProduct.is_published===false?'Show in store':'Hide in store'}</button>
          <button type="button" onClick={() => {setDeleteProduct(menuProduct);setMenuProduct(null);}} className="flex h-11 items-center gap-3 rounded-xl px-3 text-left text-[13px] text-[#B34A4A]"><Trash2 size={16} />Delete</button>
        </div></div></div>}

      {deleteProduct && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-4"><div className="w-full max-w-sm rounded-[24px] bg-white p-5"><h2 className="text-[18px] font-semibold">Delete this product?</h2><p className="mt-2 text-[13px] text-[#6B6B6B]">This can't be undone.</p><div className="mt-5 flex gap-2"><button type="button" onClick={() => setDeleteProduct(null)} className="h-11 flex-1 rounded-full border border-[#E5E5E5] text-[12px] font-semibold">Cancel</button><button type="button" onClick={() => scheduleDelete(deleteProduct)} className="h-11 flex-1 rounded-full bg-[#111] text-[12px] font-semibold text-white">Delete</button></div></div></div>}
      <UpgradePromptModal isOpen={showUpgrade} onClose={() => setShowUpgrade(false)} shop={shop} reason="product_limit" />
      <BottomNavBar />
    </div>
  );
};

export default Inventory;
