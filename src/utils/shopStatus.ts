export interface ShopStatusResult {
  status: 'free' | 'pro';
  isLive: boolean;
  label: string;
  daysLeft: number;
}

export const parseDate = (dateVal: any): Date | null => {
  if (!dateVal) return null;
  if (dateVal instanceof Date) return isNaN(dateVal.getTime()) ? null : dateVal;
  
  // Try direct parsing
  let d = new Date(dateVal);
  if (!isNaN(d.getTime())) return d;
  
  // Try cleaning format for strict browser engines (e.g. mobile Safari)
  try {
    let str = String(dateVal).trim();
    // Replace space between Date and Time with 'T'
    if (str.includes(' ') && !str.includes('T')) {
      const parts = str.split(' ');
      if (parts.length >= 2) {
        str = parts[0] + 'T' + parts.slice(1).join(' ');
      }
    }
    // Remove space before timezone offset (e.g. " +00:00" -> "+00:00")
    str = str.replace(/\s+([+-]\d+)/, '$1');
    d = new Date(str);
    if (!isNaN(d.getTime())) return d;
  } catch (_) {}
  
  return null;
};

export const getShopStatus = (shop: any): ShopStatusResult => {
  const activeUntil = shop?.active_until ? new Date(shop.active_until).getTime() : 0;
  const proActive = Number.isFinite(activeUntil) && activeUntil > Date.now();
  return {
    status: proActive ? 'pro' : 'free',
    isLive: true,
    label: proActive ? 'Pro active' : 'Free plan active',
    daysLeft: proActive ? Math.ceil((activeUntil - Date.now()) / 86400000) : 0,
  };
};
