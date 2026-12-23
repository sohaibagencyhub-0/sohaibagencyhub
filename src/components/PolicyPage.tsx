import React from 'react';

interface PolicyPageProps {
  title: string;
  body: string;
  lastUpdated: string;
  brandName: string;
}

export default function PolicyPage({ title, body, lastUpdated, brandName }: PolicyPageProps) {
  const blocks = (body || '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <main className="min-h-screen px-3 sm:px-4 py-8">
      <div className="max-w-3xl mx-auto bg-white/80 backdrop-blur-md border border-white/85 rounded-3xl shadow-sm px-5 sm:px-8 py-7">
        <a href="/" className="text-xs font-extrabold text-pink-600 hover:underline">
          ← {brandName || 'SOHAIB AGENCY HUB'}
        </a>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-3">{title}</h1>
        {lastUpdated && (
          <p className="text-xs font-semibold text-slate-500 mt-1">Last updated: {lastUpdated}</p>
        )}
        <div className="mt-5 space-y-4">
          {blocks.map((block, i) =>
            block.startsWith('## ') ? (
              <h2 key={i} className="text-base sm:text-lg font-extrabold text-slate-900 pt-2">
                {block.replace(/^##\s+/, '')}
              </h2>
            ) : (
              <p key={i} className="text-sm leading-6 font-medium text-slate-700 whitespace-pre-line">
                {block}
              </p>
            )
          )}
        </div>
        <div className="mt-8 pt-5 border-t border-slate-200 flex flex-wrap gap-3 text-xs font-extrabold">
          <a href="/terms" className="text-purple-700 hover:underline">Terms &amp; Conditions</a>
          <span className="text-slate-400">•</span>
          <a href="/refund-policy" className="text-emerald-700 hover:underline">Refund Policy</a>
          <span className="text-slate-400">•</span>
          <a href="/contact" className="text-blue-700 hover:underline">Contact</a>
          <span className="text-slate-400">•</span>
          <a
            href="https://wa.me/923069120355"
            target="_blank"
            rel="noreferrer"
            className="text-emerald-700 hover:underline"
          >
            WhatsApp: +92 306 9120355
          </a>
        </div>
      </div>
    </main>
  );
}
