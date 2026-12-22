import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, ChevronDown, ImagePlus, Loader2, Minus, Plus, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';
import { uploadImage } from '../utils/uploadImage';
import { useGlobalCategories } from '../hooks/useGlobalCategories';
import { getCategoryConfig } from '../utils/categoryConfig';
import { getProductImageLimit, canAddProduct, isPro } from '../lib/plans';
import { useShop } from '../hooks/useShop';
import { UpgradePromptModal } from './plans/UpgradePromptModal';
import { SellerSwitch } from './SellerSwitch';
import { getProductImages } from '../lib/productImages';

interface SizeStock { active: boolean; stock: number; }
interface Photo { id: string; url: string; preview: string; status: 'uploading' | 'done' | 'failed'; }
interface ProductEditorProps { edit?: boolean; }

const colourOptions = [
  { name: 'Black', hex: '#171717' }, { name: 'White', hex: '#FFFFFF' }, { name: 'Grey', hex: '#A1A1AA' },
  { name: 'Brown', hex: '#8B5E3C' }, { name: 'Beige', hex: '#D8C3A5' }, { name: 'Red', hex: '#D64545' },
  { name: 'Pink', hex: '#E8A4B7' }, { name: 'Orange', hex: '#E58B45' }, { name: 'Yellow', hex: '#E7C84B' },
  { name: 'Green', hex: '#5E9E48' }, { name: 'Blue', hex: '#3976B8' }, { name: 'Navy', hex: '#253A5B' },
  { name: 'Purple', hex: '#8064A2' }, { name: 'Cream', hex: '#F2E8D5' }, { name: 'Multi', hex: 'conic-gradient(#D64545,#E7C84B,#5E9E48,#3976B8,#8064A2,#D64545)' },
];

async function compressProductPhoto(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) { bitmap.close(); return file; }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const encode = (type: string, quality: number) => new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));
    let blob = await encode('image/webp', 0.82);
    if (!blob || blob.type !== 'image/webp') blob = await encode('image/jpeg', 0.82);
    if (blob && blob.size > 300 * 1024) {
      const smaller = await encode(blob.type, 0.72);
      if (smaller && smaller.size < blob.size) blob = smaller;
    }
    if (!blob) return file;
    const extension = blob.type === 'image/webp' ? 'webp' : 'jpg';
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.' + extension, { type: blob.type, lastModified: Date.now() });
  } catch {
    return file;
  }
}

const makePhoto = (url: string): Photo => ({ id: url + Math.random().toString(36).slice(2), url, preview: url, status: 'done' });

export const ProductEditor: React.FC<ProductEditorProps> = ({ edit = false }) => {
  const navigate = useNavigate();
  const { id: productId } = useParams<{ id: string }>();
  const { shop } = useShop();
  const { categories: globalCategories } = useGlobalCategories();
  const photoInput = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);
  const categoryRef = useRef<HTMLDivElement>(null);
  const photosRef = useRef<HTMLDivElement>(null);
  const photosStateRef = useRef<Photo[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(() => localStorage.getItem('threadzw:last-product-category') || 'Tops');
  const [sizeStock, setSizeStock] = useState<Record<string, SizeStock>>({});
  const [colours, setColours] = useState<string[]>([]);
  const [featured, setFeatured] = useState(false);
  const [visible, setVisible] = useState(true);
  const [available, setAvailable] = useState(true);
  const [moreOpen, setMoreOpen] = useState(false);
  const [sameStock, setSameStock] = useState('');
  const [touched, setTouched] = useState({ name: false, price: false });
  const [validationAttempted, setValidationAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(edit);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [success, setSuccess] = useState(false);
  const [savedProductId, setSavedProductId] = useState<string | null>(productId || null);
  const [draftPromptOpen, setDraftPromptOpen] = useState(false);
  const [formReady, setFormReady] = useState(false);

  const imageLimit = getProductImageLimit(shop);
  const pro = isPro(shop);
  const categoryConfig = useMemo(() => getCategoryConfig(category), [category]);
  const sizeOptions = useMemo(() => {
    const options = categoryConfig.sizes || [];
    return options.includes('One Size') ? options : [...options, 'One Size'];
  }, [categoryConfig]);
  const activeSizes = Object.entries(sizeStock).filter(([, value]) => value.active);
  const totalStock = activeSizes.reduce((sum, [, value]) => sum + Math.max(0, value.stock), 0);
  photosStateRef.current = photos;
  const uploadedImages = photos.filter(photo => photo.status === 'done').map(photo => photo.url);
  const isValidPrice = price.trim() !== '' && Number.isFinite(Number(price)) && Number(price) > 0;
  const nameError = touched.name && !name.trim() ? 'Enter a product name.' : '';
  const priceError = touched.price && !isValidPrice ? 'Enter a valid price.' : '';
  const photoError = validationAttempted && !photos.some(photo => photo.status === 'done' || photo.status === 'uploading') ? 'Add at least one photo to publish.' : '';
  const categoryError = validationAttempted && !category.trim() ? 'Choose a category.' : '';

  useEffect(() => {
    if (!shop?.id) return;
    let cancelled = false;
    const load = async () => {
      if (edit && productId) {
        setLoading(true);
        const { data, error } = await supabase.from('products').select('*').eq('id', productId).eq('shop_id', shop.id).single();
        if (cancelled) return;
        if (error || !data) {
          toast.error('We could not load this product.');
          navigate('/inventory');
          return;
        }
        const loadedImages = getProductImages(data);
        setName(data.name || '');
        setPrice(data.price == null ? '' : String(data.price));
        setDescription(data.description || '');
        const categoryName = data.category || 'Tops';
        setCategory(categoryName);
        setPhotos(loadedImages.map(makePhoto));
        setColours(Array.isArray(data.colours) ? data.colours : []);
        setFeatured(Boolean(data.featured ?? data.is_featured));
        setVisible(data.is_published ?? true);
        setAvailable(data.is_available ?? true);
        const nextSizes: Record<string, SizeStock> = {};
        if (Array.isArray(data.sizes)) data.sizes.forEach((entry: any) => {
          if (entry?.size) nextSizes[String(entry.size)] = { active: true, stock: Math.max(0, Math.min(999, Number(entry.quantity ?? 0))) };
        });
        if (getCategoryConfig(categoryName).skipSizes && !nextSizes['One Size']) nextSizes['One Size'] = { active: true, stock: Math.max(0, Number(data.total_stock ?? data.stock ?? 1)) };
        setSizeStock(nextSizes);
        setLoading(false);
        setFormReady(true);
        return;
      }
      const key = `threadzw:product-draft:${shop.id}`;
      const raw = localStorage.getItem(key);
      if (raw) {
        setDraftPromptOpen(true);
      }
      setFormReady(true);
    };
    void load();
    return () => { cancelled = true; };
  }, [shop?.id, edit, productId, navigate]);

  useEffect(() => {
    if (!formReady || edit || draftPromptOpen || !shop?.id) return;
    const key = `threadzw:product-draft:${shop.id}`;
    const timer = window.setTimeout(() => {
      localStorage.setItem(key, JSON.stringify({
        name, price, description, category, images: uploadedImages, sizeStock, colours, featured, visible
      }));
      localStorage.setItem('threadzw:last-product-category', category);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [formReady, edit, draftPromptOpen, shop?.id, name, price, description, category, uploadedImages.join('|'), sizeStock, colours, featured, visible]);

  const restoreDraft = () => {
    if (!shop?.id) return;
    try {
      const draft = JSON.parse(localStorage.getItem(`threadzw:product-draft:${shop.id}`) || '{}');
      setName(draft.name || '');
      setPrice(draft.price || '');
      setDescription(draft.description || '');
      setCategory(draft.category || category);
      setPhotos((draft.images || []).map(makePhoto));
      setSizeStock(draft.sizeStock || {});
      setColours(draft.colours || []);
      setFeatured(Boolean(draft.featured));
      setVisible(draft.visible !== false);
    } catch { /* Ignore an invalid local draft. */ }
    setDraftPromptOpen(false);
  };

  const uploadSelectedFiles = async (files: File[]) => {
    if (!shop?.id) return;
    const remaining = imageLimit - photos.length;
    const accepted = files.slice(0, Math.max(0, remaining));
    if (!accepted.length) {
      toast.error(pro ? 'You have reached the photo limit.' : 'Upgrade for up to 6 photos.');
      if (!pro) setShowUpgrade(true);
      return;
    }
    if (accepted.length < files.length) toast.message(`Only ${imageLimit} photos are allowed on your plan.`);
    const entries = accepted.map(file => ({ file, id: URL.createObjectURL(file) }));
    setPhotos(previous => [...previous, ...entries.map(entry => ({ id: entry.id, url: '', preview: entry.id, status: 'uploading' as const }))]);

    const worker = async (entry: { file: File; id: string }) => {
      try {
        const compressed = await compressProductPhoto(entry.file);
        const url = await uploadImage({ supabase, file: compressed, bucket: 'product-images', folder: 'product', userId: shop.id });
        setPhotos(previous => previous.map(photo => photo.id === entry.id ? { ...photo, url, preview: url, status: 'done' } : photo));
        URL.revokeObjectURL(entry.id);
      } catch (error) {
        console.error('[PRODUCT PHOTO] Upload failed:', error);
        setPhotos(previous => previous.map(photo => photo.id === entry.id ? { ...photo, status: 'failed' } : photo));
        toast.error('A photo could not be uploaded. Tap it to retry.');
      }
    };
    for (let index = 0; index < accepted.length; index += 2) {
      await Promise.all(accepted.slice(index, index + 2).map(worker));
    }
  };

  const retryPhoto = async (photo: Photo) => {
    if (!shop?.id || !photo.preview.startsWith('blob:')) return;
    try {
      const response = await fetch(photo.preview);
      const file = await response.blob();
      const url = await uploadImage({ supabase, file: await compressProductPhoto(new File([file], 'product-photo.jpg', { type: file.type || 'image/jpeg' })), bucket: 'product-images', folder: 'product', userId: shop.id });
      setPhotos(previous => previous.map(item => item.id === photo.id ? { ...item, url, preview: url, status: 'done' } : item));
    } catch { toast.error('Photo upload failed. Please select it again.'); }
  };

  const onFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    void uploadSelectedFiles(files);
    event.target.value = '';
  };

  const setStockForSize = (size: string, value: number) => {
    const safe = Math.max(0, Math.min(999, Math.floor(value)));
    setSizeStock(previous => ({ ...previous, [size]: { active: true, stock: safe } }));
  };

  useEffect(() => {
    if (categoryConfig.skipSizes && !sizeStock['One Size']?.active) {
      setSizeStock(previous => ({ ...previous, 'One Size': { active: true, stock: previous['One Size']?.stock ?? 1 } }));
    }
  }, [categoryConfig.skipSizes]);

  const changeCategory = (nextCategory: string) => {
    const nextConfig = getCategoryConfig(nextCategory);
    const allowedSizes = new Set([...(nextConfig.sizes || []), 'One Size']);
    setCategory(nextCategory);
    setSizeStock(previous => {
      if (nextConfig.skipSizes) {
        return { 'One Size': { active: true, stock: previous['One Size']?.stock ?? 1 } };
      }
      return Object.fromEntries(Object.entries(previous).filter(([size]) => allowedSizes.has(size)));
    });
    localStorage.setItem('threadzw:last-product-category', nextCategory);
  };

  const toggleSize = (size: string) => setSizeStock(previous => ({
    ...previous,
    [size]: previous[size]?.active ? { ...previous[size], active: false } : { active: true, stock: previous[size]?.stock ?? 1 }
  }));

  const makeAllSameStock = () => {
    const value = Math.max(0, Math.min(999, Math.floor(Number(sameStock))));
    if (!Number.isFinite(value)) return;
    setSizeStock(previous => {
      const next = { ...previous };
      activeSizes.forEach(([size]) => { next[size] = { active: true, stock: value }; });
      return next;
    });
  };

  const waitForUploads = async () => {
    while (photosStateRef.current.some(photo => photo.status === 'uploading')) {
      await new Promise(resolve => window.setTimeout(resolve, 150));
    }
  };

  const validateAndFocus = () => {
    setValidationAttempted(true);
    if (!photos.some(photo => photo.status === 'done' || photo.status === 'uploading')) { photosRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); toast.error('Add at least one photo.'); return false; }
    if (!name.trim()) { setTouched(previous => ({ ...previous, name: true })); nameRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); nameRef.current?.focus(); return false; }
    if (!isValidPrice) { setTouched(previous => ({ ...previous, price: true })); priceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); priceRef.current?.focus(); return false; }
    if (!category.trim()) { categoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return false; }
    return true;
  };

  const saveProduct = async (publish: boolean) => {
    if (!shop?.id || saving) return;
    setSaving(true);
    try {
      if (!edit && publish && visible) {
        const { count, error: countError } = await supabase.from('products').select('id', { count: 'exact', head: true }).eq('shop_id', shop.id).eq('is_published', true);
        if (countError) throw countError;
        const check = canAddProduct(shop, count || 0);
        if (!check.allowed) { setShowUpgrade(true); return; }
      }
      const shouldPublish = publish && visible;
      if (shouldPublish && !validateAndFocus()) return;
      await waitForUploads();
      const readyImages = photosStateRef.current.filter(photo => photo.status === 'done').map(photo => photo.url);
      if (shouldPublish && !readyImages.length) {
        throw new Error('Add at least one photo before publishing.');
      }
      const sizes = categoryConfig.skipSizes
        ? [{ size: 'One Size', quantity: sizeStock['One Size']?.stock ?? 1 }]
        : activeSizes.map(([size, value]) => ({ size, quantity: value.stock }));
      const stockTotal = sizes.reduce((sum, entry) => sum + entry.quantity, 0);
      const payload: any = {
        name: name.trim(), price: Number(price), category, description: description.trim() || null,
        images: readyImages, image_url: readyImages[0] || null, sizes, stock: stockTotal, total_stock: stockTotal,
        colours, is_published: shouldPublish,
        status: shouldPublish ? 'active' : 'paused', featured, is_available: available,
        updated_at: new Date().toISOString()
      };
      if (edit && productId) {
        const { error } = await supabase.from('products').update(payload).eq('id', productId).eq('shop_id', shop.id);
        if (error) throw error;
        for (const size of sizes) {
          await supabase.from('inventory').upsert({ product_id: productId, size: size.size, stock_count: size.quantity });
        }
        setSavedProductId(productId);
      } else {
        const { data, error } = await supabase.from('products').insert({ ...payload, shop_id: shop.id, created_at: new Date().toISOString() }).select('*').single();
        if (error) throw error;
        setSavedProductId(data.id);
      }
      if (!edit) localStorage.removeItem(`threadzw:product-draft:${shop.id}`);
      if (shouldPublish) setSuccess(true);
      else { toast.success(edit ? 'Draft saved.' : 'Product saved as draft.'); navigate('/inventory'); }
    } catch (error: any) {
      console.error('[PRODUCT SAVE] Could not save product:', error);
      const message = String(error?.message || '');
      if (message.includes('PRODUCT_LIMIT_REACHED') || message.toLowerCase().includes('quota') || error?.code === '23514') setShowUpgrade(true);
      else toast.error('Could not save this product. Please try again.');
    } finally { setSaving(false); }
  };

  const resetForAnother = () => {
    const keepCategory = category;
    setName(''); setPrice(''); setDescription(''); setPhotos([]); setSizeStock({}); setColours([]); setFeatured(false); setVisible(true); setAvailable(true);
    setCategory(keepCategory); setSizeStock(categoryConfig.skipSizes ? { 'One Size': { active: true, stock: 1 } } : {}); setSuccess(false); setSavedProductId(null);
    if (shop?.id) localStorage.removeItem(`threadzw:product-draft:${shop.id}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const storeUrl = shop?.slug ? `/shop/${shop.slug}` : '/store';
  const firstPhoto = photos.find(photo => photo.status === 'done');

  if (loading || !formReady && !edit) return <div className="min-h-screen bg-[#F4F4F5] p-6 text-[#6B6B6B]">Loading product…</div>;

  return (
    <div className="product-editor min-h-screen bg-[#F4F4F5] pb-4 text-[#111]">
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-[#E5E5E5] bg-white px-4">
        <button type="button" aria-label="Close" onClick={() => navigate('/inventory')} className="flex h-10 w-10 items-center justify-center rounded-full text-[#111]"><X size={21} /></button>
        <h1 className="text-[18px] font-semibold text-[#111]">{edit ? 'Edit product' : 'Add product'}</h1>
      </header>

      <main className="mx-auto max-w-xl space-y-5 px-4 py-5 pb-6">
        <section ref={photosRef} className="rounded-[22px] bg-white p-4 shadow-[0_6px_24px_rgba(17,17,17,.045)]">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-[15px] font-semibold">Photos</h2><span className="text-[12px] text-[#6B6B6B]">{photos.length} of {imageLimit} photos</span></div>
          <input ref={photoInput} type="file" accept="image/*" multiple className="hidden" onChange={onFiles} />
          <button type="button" onClick={() => photoInput.current?.click()} className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-[16px] border border-dashed border-[#BFC7BC] bg-[#FAFCF9] text-[#111]">
            <ImagePlus size={24} className="text-[#5E9E48]" /><span className="text-[14px] font-semibold">Add photos</span><span className="text-[11px] text-[#6B6B6B]">Camera or gallery · select multiple</span>
          </button>
          {photoError && <p className="mt-2 text-[11px] text-red-600">{photoError}</p>}
          {photos.length > 0 && <div className="mt-3 grid grid-cols-4 gap-2">
            {photos.map((photo, index) => <div key={photo.id} className="relative aspect-square overflow-hidden rounded-[13px] bg-[#F4F4F5]">
              <button type="button" onClick={() => setPhotos(previous => [photo, ...previous.filter(item => item.id !== photo.id)])} className="absolute inset-0 z-0" aria-label="Make cover"><img src={photo.preview || photo.url} alt="" loading="lazy" width="120" height="120" className="h-full w-full object-cover" /></button>
              {index === 0 && <span className="absolute bottom-1 left-1 rounded-full bg-white px-2 py-1 text-[9px] font-semibold text-[#111]">Cover</span>}
              {photo.status === 'uploading' && <span className="absolute inset-0 flex items-center justify-center bg-black/25"><Loader2 size={23} className="animate-spin text-white" /></span>}
              {photo.status === 'failed' && <button type="button" onClick={() => retryPhoto(photo)} className="absolute inset-0 flex items-center justify-center bg-black/45 text-[11px] font-semibold text-white">Retry</button>}
              <button type="button" onClick={() => setPhotos(previous => previous.filter(item => item.id !== photo.id))} className="absolute right-1 top-1 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white" aria-label="Remove photo"><X size={13} /></button>
            </div>)}
          </div>}
          {photos.length >= imageLimit && !pro && <button type="button" onClick={() => setShowUpgrade(true)} className="mt-3 text-[12px] font-semibold text-[#5E9E48]">Upgrade for up to {getProductImageLimit({ ...shop, plan: 'premium' } as any)} photos</button>}
        </section>

        <section className="rounded-[22px] bg-white p-4 shadow-[0_6px_24px_rgba(17,17,17,.045)]">
          <h2 className="mb-3 text-[15px] font-semibold">Name and price</h2>
          <label className="mb-1.5 block text-[12px] font-medium text-[#6B6B6B]">Product name</label>
          <input ref={nameRef} value={name} maxLength={80} onBlur={() => setTouched(previous => ({ ...previous, name: true }))} onChange={event => setName(event.target.value)} placeholder="e.g. Oversized graphic tee" className="seller-field h-[52px] w-full rounded-[14px] border border-[#E5E5E5] bg-white px-4 text-[14px] text-[#111] outline-none placeholder:text-[#A3A3A3]" />
          <div className="mt-1 flex justify-between"><span className="text-[11px] text-red-600">{nameError}</span><span className="text-[10px] text-[#9A9A9A]">{name.length}/80</span></div>
          <label className="mb-1.5 mt-4 block text-[12px] font-medium text-[#6B6B6B]">Price (USD)</label>
          <div className="flex h-[52px] items-center rounded-[14px] border border-[#E5E5E5] bg-white px-4 focus-within:border-[#5E9E48] focus-within:ring-2 focus-within:ring-[#5E9E48]/15"><span className="mr-2 text-[15px] font-semibold text-[#111]">$</span><input ref={priceRef} value={price} inputMode="decimal" onBlur={() => setTouched(previous => ({ ...previous, price: true }))} onChange={event => setPrice(event.target.value.replace(/[^0-9.]/g, '').slice(0, 12))} placeholder="25.00" className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-[#111] outline-none placeholder:text-[#A3A3A3]" /></div>
          {priceError && <p className="mt-1 text-[11px] text-red-600">{priceError}</p>}
        </section>

        <section ref={categoryRef} className="rounded-[22px] bg-white p-4 shadow-[0_6px_24px_rgba(17,17,17,.045)]">
          <h2 className="mb-3 text-[15px] font-semibold">Category</h2>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {[...new Set(['Tops', 'Bottoms', ...globalCategories.map(item => item.name), 'Shoes', 'Hats', 'Accessories'])].map(item => <button key={item} type="button" onClick={() => changeCategory(item)} className={`h-10 shrink-0 rounded-full px-4 text-[12px] font-semibold ${category === item ? 'bg-[#111] text-white' : 'border border-[#E5E5E5] bg-white text-[#111]'}`}>{item}</button>)}
          </div>
          {categoryError && <p className="mt-2 text-[11px] text-red-600">{categoryError}</p>}
        </section>

        <section className="rounded-[22px] bg-white p-4 shadow-[0_6px_24px_rgba(17,17,17,.045)]">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-[15px] font-semibold">Sizes and stock</h2><span className="text-[12px] text-[#6B6B6B]">{totalStock} pieces in stock</span></div>
          <div className="flex flex-wrap gap-2">
            {sizeOptions.map(size => <button key={size} type="button" onClick={() => toggleSize(size)} className={`h-10 rounded-full px-4 text-[12px] font-semibold ${sizeStock[size]?.active ? 'bg-[#111] text-white' : 'border border-[#E5E5E5] bg-white text-[#111]'}`}>{size === 'One Size' ? 'One size' : size}</button>)}
          </div>
          <div className="mt-3 space-y-2">
            {activeSizes.map(([size, value]) => <div key={size} className="flex items-center justify-between rounded-[14px] bg-[#F7F7F7] px-3 py-2"><span className="text-[13px] font-semibold">{size}</span><div className="flex items-center gap-2"><button type="button" onClick={() => setStockForSize(size, value.stock - 1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-white"><Minus size={14} /></button><input aria-label={`${size} stock`} inputMode="numeric" value={value.stock} onChange={event => setStockForSize(size, Number(event.target.value || 0))} className="w-10 bg-transparent text-center text-[13px] font-semibold outline-none" /><button type="button" onClick={() => setStockForSize(size, value.stock + 1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-white"><Plus size={14} /></button></div></div>)}
          </div>
          {activeSizes.length > 1 && <div className="mt-3 flex items-center gap-2"><input inputMode="numeric" value={sameStock} onChange={event => setSameStock(event.target.value)} placeholder="Stock for each size" className="seller-field h-10 min-w-0 flex-1 rounded-xl border border-[#E5E5E5] px-3 text-[12px] outline-none" /><button type="button" onClick={makeAllSameStock} className="text-[12px] font-semibold text-[#5E9E48]">Same stock for all sizes</button></div>}
        </section>

        <section className="overflow-hidden rounded-[22px] bg-white shadow-[0_6px_24px_rgba(17,17,17,.045)]">
          <button type="button" onClick={() => setMoreOpen(value => !value)} className="flex h-14 w-full items-center justify-between px-4 text-left"><span className="text-[15px] font-semibold">More options</span><ChevronDown size={18} className={`transition-transform ${moreOpen ? 'rotate-180' : ''}`} /></button>
          {moreOpen && <div className="space-y-5 border-t border-[#E5E5E5] p-4">
            <div><h3 className="mb-3 text-[13px] font-semibold">Colours</h3><div className="grid grid-cols-5 gap-x-2 gap-y-3">{colourOptions.map(option => <button key={option.name} type="button" onClick={() => setColours(previous => previous.includes(option.name) ? previous.filter(item => item !== option.name) : [...previous, option.name])} className="flex min-w-0 flex-col items-center gap-1.5 text-center"><span className="relative flex h-11 w-11 items-center justify-center rounded-full border border-[#E5E5E5]" style={{ background: option.hex }} >{colours.includes(option.name) && <Check size={17} className={option.name === 'White' || option.name === 'Yellow' || option.name === 'Cream' ? 'text-[#111]' : 'text-white'} />}</span><span className="w-full break-words text-[11px] leading-tight text-[#555]">{option.name}</span></button>)}</div></div>
            <div><div className="mb-2 flex items-center justify-between"><label className="text-[13px] font-semibold">Description</label><span className="text-[11px] text-[#6B6B6B]">{description.length}/500</span></div><textarea value={description} maxLength={500} onChange={event => setDescription(event.target.value)} rows={4} placeholder="Tell customers a little more about this product" className="w-full resize-none rounded-[14px] border border-[#E5E5E5] p-3 text-[13px] text-[#111] outline-none focus:border-[#5E9E48] focus:ring-2 focus:ring-[#5E9E48]/15 placeholder:text-[#A3A3A3]" /></div>
            <div className="flex items-center justify-between"><div><p className="text-[13px] font-semibold">Feature on store home</p><p className="text-[11px] text-[#6B6B6B]">Show this product near the top of your store.</p></div><SellerSwitch checked={featured} onChange={setFeatured} label="Feature on store home" /></div>
          </div>}
        </section>

        <section className="rounded-[22px] bg-white p-4 shadow-[0_6px_24px_rgba(17,17,17,.045)]">
          <div className="flex items-center justify-between gap-3"><div><h2 className="text-[15px] font-semibold">Visibility</h2><p className="mt-1 text-[11px] text-[#6B6B6B]">Customers can see and order this product.</p></div><SellerSwitch checked={visible} onChange={setVisible} label="Show in my store" /></div>
        </section>
      </main>

      <footer className="sticky bottom-0 z-30 border-t border-[#E5E5E5] bg-white px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto max-w-xl"><button type="button" disabled={saving} onClick={() => void saveProduct(true)} className="flex h-[52px] w-full items-center justify-center rounded-full bg-[#111] text-[14px] font-semibold text-white disabled:opacity-60">{saving ? <Loader2 size={18} className="animate-spin" /> : edit ? 'Save changes' : 'Publish'}</button><button type="button" disabled={saving} onClick={() => void saveProduct(false)} className="mt-2 h-8 w-full text-[12px] font-semibold text-[#6B6B6B]">Save as draft</button></div>
      </footer>

      <UpgradePromptModal isOpen={showUpgrade} onClose={() => setShowUpgrade(false)} shop={shop} reason="product_limit" />
      {draftPromptOpen && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-5"><div className="w-full max-w-sm rounded-[22px] bg-white p-5"><h2 className="text-[18px] font-semibold">Continue your draft?</h2><p className="mt-2 text-[13px] text-[#6B6B6B]">You have an unfinished product saved on this device.</p><div className="mt-5 flex gap-2"><button type="button" onClick={() => { if (shop?.id) localStorage.removeItem(`threadzw:product-draft:${shop.id}`); setDraftPromptOpen(false); }} className="h-11 flex-1 rounded-full border border-[#E5E5E5] text-[12px] font-semibold">Start fresh</button><button type="button" onClick={restoreDraft} className="h-11 flex-1 rounded-full bg-[#111] text-[12px] font-semibold text-white">Continue draft</button></div></div></div>}
      {success && <div className="fixed inset-0 z-[130] flex items-end justify-center bg-black/40 p-3 sm:items-center"><div className="w-full max-w-sm rounded-[24px] bg-white p-5 pb-6"><div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#E5E5E5]" /><h2 className="text-[20px] font-bold">Your product is live</h2>{firstPhoto && <img src={firstPhoto.url} alt={name} width="96" height="96" className="mt-4 h-24 w-24 rounded-[14px] object-cover" />}<p className="mt-2 text-[14px] font-semibold">{name}</p><div className="mt-5 grid gap-2"><button type="button" onClick={() => navigate(`${storeUrl}?page=product&productId=${encodeURIComponent(savedProductId || '')}`)} className="h-12 rounded-full bg-[#111] text-[13px] font-semibold text-white">View in store</button><button type="button" onClick={resetForAnother} className="h-12 rounded-full border border-[#E5E5E5] text-[13px] font-semibold">Add another</button><button type="button" onClick={() => navigate('/inventory')} className="h-10 text-[12px] font-semibold text-[#6B6B6B]">Done</button></div></div></div>}
    </div>
  );
};

export default ProductEditor;
