import React from 'react';
import { PricingPlans } from './PricingPlans';

interface ProUpgradePaywallCardProps {
  onBack?: () => void;
  onSuccess?: () => void;
}

export const ProUpgradePaywallCard: React.FC<ProUpgradePaywallCardProps> = ({ onBack }) => (
  <PricingPlans inSheet onBack={onBack} />
);

export default ProUpgradePaywallCard;
