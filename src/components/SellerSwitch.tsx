import React from 'react';

interface SellerSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

export const SellerSwitch: React.FC<SellerSwitchProps> = ({ checked, onChange, label, disabled = false }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className="seller-switch-hit flex min-h-12 items-center justify-center disabled:opacity-50"
  >
    <span className={`relative block h-8 w-[52px] shrink-0 rounded-full transition-colors duration-200 ${checked ? 'bg-[#5E9E48]' : 'bg-[#D4D4D8]'}`}>
      <span className={`absolute left-0.5 top-0.5 h-7 w-7 rounded-full bg-white shadow-sm transition-transform duration-200 ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
    </span>
  </button>
);

export default SellerSwitch;
