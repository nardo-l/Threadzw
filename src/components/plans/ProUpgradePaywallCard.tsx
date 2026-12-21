import React from 'react';
import { PricingPlans } from './PricingPlans';
import { Shop } from '../../types';

interface ProUpgradePaywallCardProps {
  shop?: Shop | null;
  productCount?: number;
  onBack?: () => void;
  onSuccess?: () => void;
}

export const ProUpgradePaywallCard: React.FC<ProUpgradePaywallCardProps> = ({ onBack }) => (
  <PricingPlans inSheet onBack={onBack} />
);

export default ProUpgradePaywallCard;
