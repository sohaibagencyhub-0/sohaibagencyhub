'use client';
import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const VAPID_PUBLIC = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export default function NotificationBell() {
  const pathname = usePathname();
  const isAdmin = pathname?.includes('sah-panel-7392');
  const [state, setState] = useState<'idle' | 'on' | 'busy' | 'denied'>('idle');
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('Sohaib Agency Hub Shop');
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'granted') setState('on');
    if ('Notification' in window && Notification.permission === 'denied') setState('denied');
  }, []);

  async function enable() {
    try {
      setState('busy');
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { setState('denied'); return; }
      const reg = await navigator.serviceWorker.register('/sw.js');
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC),
      });
      await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: sub.toJSON(), role: isAdmin ? 'admin' : 'customer' }),
      });
      setState('on');
      setMsg(isAdmin ? 'Order notifications ON' : 'Notifications ON');
    } catch {
      setState('idle');
      setMsg('Notification on nahi ho saki');
    }
  }

  async function sendOffer() {
    if (!text.trim()) return;
    setMsg('Bhej raha hai...');
    const res = await fetch('/api/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, body: text, url: '/' }),
    });
    const data = await res.json().catch(() => ({}));
    setMsg(data.success ? `Bhej diya: ${data.sent} logo ko` : 'Nahi gaya, dobara try karo');
    if (data.success) setText('');
  }

  return (
    <div className="fixed bottom-44 right-4 z-[990] flex flex-col items-end gap-2">
      {open && (
        <div className="w-72 rounded-2xl bg-slate-900/95 border border-white/20 p-4 text-white shadow-2xl backdrop-blur-md">
          <div className="font-bold text-sm mb-1">🔔 Notifications</div>
          <p className="text-xs text-gray-300 mb-3">
            {isAdmin ? 'Naya order aaye to is mobile par notification aayegi.' : 'Offer aur nayi service ki khabar sab se pehle milegi.'}
          </p>
          {state !== 'on' ? (
            <button onClick={enable} disabled={state === 'busy'} className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-pink-500 font-bold text-sm">
              {state === 'busy' ? 'Wait...' : state === 'denied' ? 'Browser settings se Allow karo' : 'Notification ON karo'}
            </button>
          ) : (
            <div className="text-xs text-emerald-300 font-bold">✅ Notification ON hai</div>
          )}
          {isAdmin && (
            <div className="mt-4 border-t border-white/10 pt-3">
              <div className="font-bold text-xs mb-2">📣 Sab customers ko offer bhejo</div>
              <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full mb-2 rounded-lg bg-white/10 px-3 py-2 text-xs outline-none" placeholder="Title" />
              <textarea value={text} onChange={(e) => setText(e.target.value)} className="w-full mb-2 rounded-lg bg-white/10 px-3 py-2 text-xs outline-none" rows={3} placeholder="Offer likho, maslan: CapCut Pro sirf Rs 350 mein!" />
              <button onClick={sendOffer} className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-pink-600 font-bold text-sm">Send Notification</button>
            </div>
          )}
          {msg && <div className="mt-2 text-xs text-cyan-200">{msg}</div>}
        </div>
      )}
      <button onClick={() => setOpen(!open)} aria-label="Notifications" className="w-12 h-12 rounded-full bg-gradient-to-r from-amber-500 to-pink-600 text-white shadow-xl border border-white/30 text-lg">
        🔔
      </button>
    </div>
  );
}
