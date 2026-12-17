import { CartItem } from '../components/storefront/types';

export const buildCartWhatsAppUrl = (shop: any, cart: CartItem[]): string => {
  const rawNum = (shop?.whatsapp_number || shop?.whatsapp || shop?.phone || '').toString();
  let cleanPhone = rawNum.replace(/\D/g, '');
  if (cleanPhone.startsWith('0')) cleanPhone = `263${cleanPhone.substring(1)}`;
  else if (!cleanPhone.startsWith('263') && cleanPhone.length > 0) cleanPhone = `263${cleanPhone}`;
  if (!cleanPhone) cleanPhone = '263771234567';

  const total = cart.reduce((sum, item) => sum + Number(item.product?.price || 0) * item.quantity, 0);
  const shopName = shop?.name || 'Store';
  let message = `Hello *${shopName}*! 👋\nI'd like to place an order from your shop:\n\n`;

  cart.forEach((item, index) => {
    const sizeText = item.size ? `Size: ${item.size}` : '';
    const colorText = item.color ? `Color: ${item.color}` : '';
    const options = [sizeText, colorText].filter(Boolean).join(' | ');
    message += `${index + 1}. *${item.product.name}*\n`;
    if (options) message += `   ${options}\n`;
    message += `   Qty: ${item.quantity} × $${item.product.price} = $${Number(item.product.price || 0) * item.quantity} USD\n\n`;
  });

  message += `*Total Order Value: $${total} USD*\n\nPlease confirm item availability and store collection/delivery details. Thank you!`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
};
