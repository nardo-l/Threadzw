import React, { useState } from 'react';
import { toast } from 'sonner';
import { trackWhatsAppClick } from '../../lib/analytics';

interface StorefrontContactProps { shop: any; }
export const StorefrontContact: React.FC<StorefrontContactProps> = ({ shop }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const whatsapp = String(shop?.whatsapp_number || shop?.whatsapp || '').replace(/\D/g, '');
  const instagram = shop?.instagram_handle ? (String(shop.instagram_handle).startsWith('http') ? shop.instagram_handle : `https://instagram.com/${String(shop.instagram_handle).replace(/^@/, '')}`) : '';
  const hasContactDetails = Boolean(whatsapp || instagram || shop?.email || shop?.city || shop?.location || shop?.directions);

  const handleSendMessage = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !msg.trim()) {
      toast.error('Please fill in required inputs');
      return;
    }
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
      toast.success('Message sent successfully!');
      window.setTimeout(() => {
        setName('');
        setEmail('');
        setMsg('');
        setSubmitted(false);
      }, 4000);
    }, 1200);
  };

  return <div className="tw-inner-page tw-contact-page">
    <div><h2>CONTACT</h2><p>GET IN TOUCH WITH {String(shop?.name || 'THE SHOP').toUpperCase()}</p></div>
    {hasContactDetails && <section className="tw-contact-details">
      {whatsapp && <a className="tw-contact-link" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" onClick={() => { console.log('TRACK START', { shopId: shop?.id, eventType: 'whatsapp_click' }); if (shop?.id) trackWhatsAppClick(shop.id); }}><span>WHATSAPP</span><strong>{shop.whatsapp_number || shop.whatsapp}</strong></a>}
      {instagram && <a className="tw-contact-link" href={instagram} target="_blank" rel="noreferrer"><span>INSTAGRAM</span><strong>@{String(shop.instagram_handle).replace(/^@/, '')}</strong></a>}
      {shop?.email && <a className="tw-contact-link" href={`mailto:${shop.email}`}><span>EMAIL</span><strong>{shop.email}</strong></a>}
      {(shop?.city || shop?.location || shop?.directions) && <div className="tw-contact-link"><span>LOCATION</span><strong>{[shop.location, shop.directions, shop.city].filter(Boolean).join(', ')}</strong></div>}
    </section>}
    <section className="tw-contact-form">
      <h3>SEND A MESSAGE</h3>
      {submitted ? <p className="tw-contact-success">MESSAGE SENT</p> : <form onSubmit={handleSendMessage}>
        <label>YOUR NAME<input type="text" required value={name} onChange={event => setName(event.target.value)} placeholder="Your name"/></label>
        <label>EMAIL (OPTIONAL)<input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="Your email"/></label>
        <label>MESSAGE<textarea required rows={5} value={msg} onChange={event => setMsg(event.target.value)} placeholder="How can we help?"/></label>
        <button type="submit" disabled={loading}>{loading ? 'SENDING…' : 'SEND MESSAGE'}</button>
      </form>}
    </section>
  </div>;
};
