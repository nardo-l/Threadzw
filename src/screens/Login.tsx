import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { AlertCircle, Eye, EyeOff, ArrowLeft, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { withTimeout } from '../lib/withTimeout';

const LOGIN_REQUEST_TIMEOUT_MS = 15000;

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!value || !password) {
      setLoginError('Enter your email or username and password to continue.');
      return;
    }

    const loginEmail = value.includes('@') ? value : value + '@threadzw.app';
    setLoading(true);
    setLoginError(null);
    setShake(false);

    try {
      const { data, error } = await withTimeout(
        supabase.auth.signInWithPassword({ email: loginEmail, password }),
        LOGIN_REQUEST_TIMEOUT_MS,
        'SIGNIN'
      );
      if (error) throw error;
      if (!data?.session || !data?.user) throw new Error('SIGNIN_FAILED');
      navigate('/dashboard');
    } catch (err: any) {
      console.error('[LOGIN] sign in failed:', err);
      setPassword('');
      setShake(true);
      setLoginError('Wrong username or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="seller-login-page fixed inset-0 z-[45] overflow-y-auto font-sans text-[#111] selection:bg-[#DDEED5]" style={{ background: "radial-gradient(ellipse 120% 42% at 50% 0%, rgba(194, 224, 181, 0.62), transparent 78%), #F8FAF7" }}>
      <div className="mx-auto flex h-full w-full max-w-md flex-col">
        <header className="flex h-20 shrink-0 items-center justify-between px-5">
          <button onClick={() => navigate('/')} aria-label="Back to home" className="flex h-10 w-10 items-center justify-center rounded-full border border-black/10 bg-white/80 text-[#111]"><ArrowLeft size={18} /></button>
          <span className="text-lg font-black tracking-tight">ThreadZW</span>
          <span className="w-10" />
        </header>
        <main className="flex-1 overflow-y-auto px-5 py-7">
          <div className="space-y-8">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[.22em] text-[#6E9861]">WELCOME BACK</p>
              <h1 className="mt-3 text-4xl font-black leading-none tracking-tight">Sign in.</h1>
              <p className="mt-3 text-sm leading-6 text-[#777]">Sign in to manage your ThreadZW storefront.</p>
            </div>

            {loginError && (
              <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-red-200 bg-red-50 p-4">
                <div className="flex gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600"><AlertCircle size={18} /></div>
                  <div><p className="text-sm font-black text-red-800">Couldn't sign you in</p><p className="mt-1 text-xs leading-5 text-red-700">{loginError}</p></div>
                </div>
                <div className="mt-4 flex gap-2">
                  <button type="button" onClick={() => { setLoginError(null); setShake(false); }} className="flex-1 rounded-xl border border-black/10 bg-white py-2.5 text-xs font-semibold text-[#111]">Try again</button>
                  <button type="button" onClick={() => navigate('/signup')} className="flex-1 rounded-xl bg-[#111] py-2.5 text-xs font-semibold text-white">Create account</button>
                </div>
              </motion.div>
            )}

            <form onSubmit={handleLogin} className="space-y-5">
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#555]">Email or username</label>
                <input type="text" required value={email} onChange={e => setEmail(e.target.value)} placeholder="username or email" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="h-14 w-full rounded-2xl border border-[#E8E8E8] bg-white px-4 text-sm font-medium text-[#111] outline-none placeholder:text-[#A3A3A3] focus:border-[#85AA78]" />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#555]">Password</label>
                <motion.div animate={shake ? { x: [-8, 8, -6, 6, 0] } : {}}>
                  <div className="relative">
                    <input type={showPassword ? 'text' : 'password'} required value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" autoComplete="current-password" className="h-14 w-full rounded-2xl border border-[#E8E8E8] bg-white px-4 pr-12 text-sm font-medium text-[#111] outline-none placeholder:text-[#A3A3A3] focus:border-[#85AA78]" />
                    <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777] hover:text-[#111]">{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button>
                  </div>
                </motion.div>
              </div>
              <button type="submit" disabled={loading} className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-[#111] text-sm font-semibold text-white shadow-sm transition hover:bg-black disabled:opacity-50">
                {loading ? <Loader2 size={19} className="animate-spin" /> : 'Log In'}
              </button>
            </form>
            <p className="text-center text-sm text-zinc-500">Don't have an account? <Link to="/signup" className="font-semibold text-[#111] underline underline-offset-4">Sign up</Link></p>
          </div>
        </main>
      </div>
    </div>
  );
};
