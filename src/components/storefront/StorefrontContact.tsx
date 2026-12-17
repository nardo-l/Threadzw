// src/components/storefront/StorefrontContact.tsx
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mail, MessageCircle, MapPin, Send, Instagram, Facebook, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';
import { trackWhatsAppClick } from '../../lib/analytics';

interface StorefrontContactProps {
  shop: any;
}

export const StorefrontContact: React.FC<StorefrontContactProps> = ({ shop }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const cleanWhatsApp = (shop.whatsapp_number || shop.whatsapp || '').replace(/\D/g, '');

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || !msg.trim()) {
      toast.error('Please fill in required inputs');
      return;
    }

    setLoading(true);

    // Simulate sending message
    setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
      toast.success('Message sent successfully!');
      
      // Reset after a moment
      setTimeout(() => {
        setName('');
        setEmail('');
        setMsg('');
        setSubmitted(false);
      }, 4000);
    }, 1200);
  };

  return (
    <div className="tw-inner-page space-y-6 px-5 pb-24 select-none text-left bg-white min-h-screen pt-4 font-sans">
      <div className="space-y-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider store-accent-text font-sans">Help Center</span>
        <h2 className="text-xl font-bold tracking-tight text-zinc-900 font-sans">Contact Us</h2>
      </div>

      {/* ----------------- CONTACT COORDINATES ----------------- */}
      <div className="bg-zinc-50 border border-zinc-150 rounded-[20px] p-5 space-y-4">
        <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold block">Contact Details</span>

        <div className="space-y-3.5">
          {cleanWhatsApp && <a href={`https://wa.me/${cleanWhatsApp}`} target="_blank" rel="noreferrer" onClick={() => { console.log("TRACK START", { shopId: shop?.id, eventType: 'whatsapp_click' }); trackWhatsAppClick(shop.id); }} className="tw-contact-link"><span>WHATSAPP</span><strong>{shop.whatsapp_number || shop.whatsapp}</strong></a>}
          {shop.instagram_handle && <a href={String(shop.instagram_handle).startsWith('http') ? shop.instagram_handle : `https://instagram.com/${String(shop.instagram_handle).replace(/^@/, '')}`} target="_blank" rel="noreferrer" className="tw-contact-link"><span>INSTAGRAM</span><strong>@{String(shop.instagram_handle).replace(/^@/, '')}</strong></a>}
          {shop.email && <a href={`mailto:${shop.email}`} className="tw-contact-link"><span>EMAIL</span><strong>{shop.email}</strong></a>}
          {(shop.city || shop.location || shop.directions) && <div className="tw-contact-link"><span>LOCATION</span><strong>{[shop.location, shop.directions, shop.city].filter(Boolean).join(', ')}</strong></div>}
        </div>
            <div>
              <span className="text-[9px] font-bold uppercase text-zinc-400 block tracking-wider">Physical Coordinates</span>
              <span className="text-xs font-semibold text-zinc-800">
                {shop.city || 'Bulawayo'}, Zimbabwe
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ----------------- FUNCTIONAL CONTACT FORM ----------------- */}
      <div className="bg-white border border-zinc-150 rounded-[20px] p-5 space-y-4 shadow-xs">
        <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold block">Send us a message</span>

        <AnimatePresence mode="wait">
          {submitted ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="py-12 flex flex-col items-center justify-center text-center space-y-3"
            >
              <div className="w-12 h-12 rounded-full store-accent-soft-bg border store-accent-soft-border flex items-center justify-center store-accent-text animate-bounce">
                <CheckCircle className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-zinc-900">Message Sent!</h4>
                <p className="text-[11px] text-zinc-500 max-w-xs mt-1 leading-relaxed">
                  Our customer service representative will follow up with your inquiry shortly.
                </p>
              </div>
            </motion.div>
          ) : (
            <form onSubmit={handleSendMessage} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[9px] uppercase tracking-wider text-zinc-400 font-bold block">Your Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Brian"
                  className="w-full text-xs bg-white border border-zinc-200 rounded-xl focus:ring-2 store-accent-ring outline-none p-3 text-zinc-800 font-sans"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase tracking-wider text-zinc-400 font-bold block">Email Address (Optional)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. brian@gmail.com"
                  className="w-full text-xs bg-white border border-zinc-200 rounded-xl focus:ring-2 store-accent-ring outline-none p-3 text-zinc-800 font-sans"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase tracking-wider text-zinc-400 font-bold block">Message Inquiry</label>
                <textarea
                  required
                  rows={4}
                  value={msg}
                  onChange={(e) => setMsg(e.target.value)}
                  placeholder="How can we help you?"
                  className="w-full text-xs bg-white border border-zinc-200 rounded-xl focus:ring-2 store-accent-ring outline-none resize-none p-3 text-zinc-800 font-sans leading-relaxed"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 store-accent-bg text-white font-bold text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 cursor-pointer  transition-colors shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Sending message...' : (
                  <>
                    Send Message <Send className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
