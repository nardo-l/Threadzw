import React from 'react';
import { PricingPlans } from './PricingPlans';
import { Shop, SellerCategory } from '../../types';

export type UpgradeTriggerReason = 'product_limit'|'usage_quota'|'vehicle_limit'|'image_limit'|'template_locked'|'analytics_locked'|'branding_locked';
interface UpgradePromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  shop?: Shop | null;
  category?: SellerCategory;
  reason?: UpgradeTriggerReason;
  customTitle?: string;
  customMessage?: string;
}

export const UpgradePromptModal: React.FC<UpgradePromptModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/45 p-3 sm:items-center sm:p-5">
      <div className="my-auto w-full max-w-xl overflow-hidden rounded-[24px] bg-[#F4F4F5] shadow-2xl" role="dialog" aria-modal="true" aria-label="Choose your plan">
        <PricingPlans inSheet onBack={onClose} />
      </div>
    </div>
  );
};
