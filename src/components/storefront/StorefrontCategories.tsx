import React, { useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';

interface StorefrontCategoriesProps {
  products: any[];
  categories: any[];
  onNavigateToPage: (page: any, params?: any) => void;
}
export const StorefrontCategories: React.FC<StorefrontCategoriesProps> = ({ products, categories, onNavigateToPage }) => {
  const categoryRows = useMemo(() => (categories || []).map(category => typeof category === 'string' ? category : category?.name).filter(Boolean).map((name: string) => ({
    name,
    count: products.filter(product => product.is_published !== false && String(product.category || '').toLowerCase() === name.toLowerCase()).length
  })), [categories, products]);
  return <div className="tw-inner-page tw-categories-page">
    <div><h2>CATEGORIES</h2><p>EXPLORE THE COLLECTION BY CATEGORY</p></div>
    {categoryRows.length ? <div className="tw-category-list">{categoryRows.map(({ name, count }) => <button key={name} onClick={() => onNavigateToPage('shop', { category: name })}><span><strong>{name}</strong><small>{count} {count === 1 ? 'PIECE' : 'PIECES'}</small></span><ArrowUpRight size={18}/></button>)}</div> : <p className="tw-empty-message">No categories have been added yet.</p>}
  </div>;
};
