import React from 'react';
import { ShopLogo, ShopBanner } from '../ui/ShopImage';

interface StorefrontAboutProps {
  shop: any;
  onNavigateToPage: (page: any) => void;
}
export const StorefrontAbout: React.FC<StorefrontAboutProps> = ({ shop, onNavigateToPage }) => {
  const description = shop?.bio || shop?.description || '';
  return <div className="tw-inner-page tw-about-page">
    <div><h2>ABOUT</h2><p>{shop?.name}</p></div>
    {shop?.banner_url && <div className="tw-about-banner"><ShopBanner shop={shop} height="100%" className="w-full h-full object-cover"/></div>}
    {shop?.logo_url || shop?.avatar_url ? <div className="tw-about-identity"><ShopLogo shop={shop} size={64}/><span>{shop?.name}</span></div> : null}
    {description && <p className="tw-about-description">{description}</p>}
    {shop?.city && <p className="tw-about-location">{shop.city}</p>}
    <button type="button" className="tw-about-shop-button" onClick={() => onNavigateToPage('shop')}>EXPLORE SHOP</button>
  </div>;
};
