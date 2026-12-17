// src/components/storefront/StorefrontWishlist.tsx
import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { Heart, Trash2, ShoppingBag } from 'lucide-react';
import { StorefrontProductCard } from './StorefrontChrome';

interface StorefrontWishlistProps {
  shop?: any;
  products: any[];
  wishlist: string[];
  onToggleWishlist: (productId: string) => void;
  onAddToCartDirectly: (product: any) => void;
  onNavigateToPage: (page: any, params?: any) => void;
}

export const StorefrontWishlist: React.FC<StorefrontWishlistProps> = ({
  shop,
  products,
  wishlist,
  onToggleWishlist,
  onAddToCartDirectly,
  onNavigateToPage
}) => {
  // Filter products in wishlist
  const wishlistedItems = useMemo(() => {
    return products.filter(p => wishlist.includes(p.id));
  }, [products, wishlist]);

  return (
    <div className="tw-inner-page space-y-6 px-5 pb-24 select-none text-left bg-white min-h-screen pt-4">
      <div className="space-y-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider store-accent-text font-sans">Favorites</span>
        <h2 className="text-xl font-bold tracking-tight text-zinc-900 font-sans">Your Wishlist</h2>
      </div>

      {wishlistedItems.length === 0 ? (
        <div className="py-24 text-center text-zinc-400 space-y-4">
          <Heart className="w-12 h-12 mx-auto text-zinc-200 animate-pulse fill-zinc-100" />
          <p className="text-xs font-semibold tracking-wide text-zinc-500 font-sans">Your wishlist is empty</p>
          <button
            onClick={() => onNavigateToPage('shop')}
            className="px-6 py-2.5 store-accent-bg text-white text-xs font-semibold rounded-xl  transition-colors cursor-pointer shadow-sm"
          >
            Browse Collections
          </button>
        </div>
      ) : (
        <div className="tw-product-grid">
          {wishlistedItems.map(product => <div className="tw-wishlist-card" key={product.id}>
            <StorefrontProductCard product={product} onOpen={() => onNavigateToPage('product', { productId: product.id })} onAddToCart={(item, size, color) => onAddToCartDirectly(item)}/>
            <button className="tw-wishlist-remove" type="button" onClick={() => onToggleWishlist(product.id)}>REMOVE FROM SAVED</button>
          </div>)}
        </div>
      )}
    </div>
  );
};
