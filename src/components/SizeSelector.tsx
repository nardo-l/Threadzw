import React from 'react';
import { Check } from 'lucide-react';

interface SizeSelectorProps {
  sizes: string[];
  selectedSizes: Record<string, { active: boolean; stock: number }>;
  onToggleSize: (size: string) => void;
  isStorage?: boolean;
}

export const SizeSelector: React.FC<SizeSelectorProps> = ({ sizes, selectedSizes, onToggleSize, isStorage = false }) => (
  <div className="space-y-3">
    <label className="block text-[13px] font-semibold text-[#111]">{isStorage ? 'Storage options' : 'Available sizes'}</label>
    <div className="flex flex-wrap gap-2">
      {sizes.map(size => {
        const selected = Boolean(selectedSizes[size]?.active);
        return (
          <button key={size} type="button" onClick={() => onToggleSize(size)}
            className={`flex h-10 items-center gap-2 rounded-full px-4 text-[12px] font-semibold transition-colors ${selected ? 'bg-[#111] text-white' : 'border border-[#E5E5E5] bg-white text-[#111]'}`}>
            <span>{size}</span>{selected && <Check size={13} />}
          </button>
        );
      })}
    </div>
  </div>
);

export default SizeSelector;
