import React, { useEffect, useMemo, useState } from 'react';
import { StorefrontProductCard } from './StorefrontChrome';

interface StorefrontShopProps {
  shop: any;
  products: any[];
  categories: any[];
  onNavigateToPage: (page: any, params?: any) => void;
  onAddToCart: (product: any, size: string, color: string) => void;
  initialCategory?: string;
  initialSort?: string;
}
const sortOptions = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price low to high' },
  { value: 'price-desc', label: 'Price high to low' }
];

export const StorefrontShop: React.FC<StorefrontShopProps> = ({ shop, products, categories, onNavigateToPage, onAddToCart, initialCategory = 'all', initialSort = 'featured' }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [sortBy, setSortBy] = useState(initialSort);
  const [visibleCount, setVisibleCount] = useState(12);

  useEffect(() => setSelectedCategory(initialCategory), [initialCategory]);
  useEffect(() => setSortBy(initialSort), [initialSort]);

  const filteredProducts = useMemo(() => {
    let result = products.filter(product => product.is_published !== false);
    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      result = result.filter(product => [product.name, product.category, product.description].some(value => String(value || '').toLowerCase().includes(query)));
    }
    if (selectedCategory && selectedCategory !== 'all') {
      result = result.filter(product => String(product.category || '').toLowerCase() === selectedCategory.toLowerCase());
    }
    result = [...result];
    if (sortBy === 'featured') result.sort((a, b) => Number(Boolean(b.is_featured)) - Number(Boolean(a.is_featured)));
    else if (sortBy === 'newest') result.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
    else if (sortBy === 'price-asc') result.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    else if (sortBy === 'price-desc') result.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    return result;
  }, [products, searchQuery, selectedCategory, sortBy]);

  const categoryNames = categories.map(category => typeof category === 'string' ? category : category?.name).filter(Boolean);
  const bio = shop?.bio || shop?.description || '';

  return <div className="tw-inner-page tw-shop-page">
    <div className="tw-shop-page-heading"><h1 className="tw-page-title">SHOP ALL</h1>{bio && <p className="tw-shop-intro">{bio}</p>}</div>
    <div className="tw-shop-toolbar">
      <span className="tw-eyebrow">{filteredProducts.length} PIECES</span>
      <div className="tw-shop-selects">
        {categoryNames.length > 0 && <label><span>CATEGORY</span><select value={selectedCategory} onChange={event => { setSelectedCategory(event.target.value); setVisibleCount(12); }}><option value="all">All</option>{categoryNames.map((name: string) => <option key={name} value={name}>{name}</option>)}</select></label>}
        <label><span>SORT BY</span><select value={sortBy} onChange={event => setSortBy(event.target.value)}>{sortOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      </div>
    </div>
    <div className="tw-shop-search"><input type="search" value={searchQuery} onChange={event => { setSearchQuery(event.target.value); setVisibleCount(12); }} placeholder="SEARCH THE COLLECTION" aria-label="Search products"/></div>
    {filteredProducts.length ? <div className="tw-product-grid">{filteredProducts.slice(0, visibleCount).map(product => <StorefrontProductCard key={product.id} product={product} onOpen={() => onNavigateToPage('product', { productId: product.id })} onAddToCart={onAddToCart}/>)}</div> : <div className="tw-shop-empty"><p>NO PIECES FOUND</p><span>Try another search or category.</span></div>}
    {visibleCount < filteredProducts.length && <button className="tw-load-more" type="button" onClick={() => setVisibleCount(count => count + 12)}>LOAD MORE</button>}
  </div>;
};
