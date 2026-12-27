'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export function AntiScrapeProtectionShield() {
  const pathname = usePathname();
  const [warningToast, setWarningToast] = useState<string | null>(null);

  // Admin route bypass: Do not restrict inside /sah-panel-7392 or admin sessions
  const isAdminRoute =
    pathname?.startsWith('/sah-panel-7392') ||
    (typeof window !== 'undefined' &&
      (window.location.hash.includes('admin') ||
        window.location.hash.includes('sah-panel-7392') ||
        window.location.pathname.includes('sah-panel-7392')));

  useEffect(() => {
    if (isAdminRoute) return;

    // 1. Right-Click Context Menu Protection
    const handleContextMenu = (e: MouseEvent) => {
      // Allow right-click only inside form inputs/textareas for paste operations
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        return;
      }
      e.preventDefault();
      triggerToast('🔒 Security Notice: Right-click inspection is disabled.');
    };

    // 2. Keyboard Inspection & Save Shortcut Interception
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e) return;
      const isCtrlOrCmd = Boolean(e.ctrlKey || e.metaKey);
      const key = (e.key || '').toLowerCase();
      const code = e.code || '';

      // F12 (DevTools)
      if (code === 'F12' || e.keyCode === 123) {
        e.preventDefault();
        e.stopPropagation();
        triggerToast('🛡️ DevTools inspection is disabled by security policy.');
        return false;
      }

      // Ctrl+Shift+I / Cmd+Opt+I (Inspect Element)
      if (isCtrlOrCmd && e.shiftKey && (key === 'i' || code === 'KeyI')) {
        e.preventDefault();
        e.stopPropagation();
        triggerToast('🛡️ Developer inspection tools are disabled.');
        return false;
      }

      // Ctrl+Shift+J / Cmd+Opt+J (Console)
      if (isCtrlOrCmd && e.shiftKey && (key === 'j' || code === 'KeyJ')) {
        e.preventDefault();
        e.stopPropagation();
        triggerToast('🛡️ Console inspection is disabled.');
        return false;
      }

      // Ctrl+Shift+C (Inspect Element Picker)
      if (isCtrlOrCmd && e.shiftKey && (key === 'c' || code === 'KeyC')) {
        e.preventDefault();
        e.stopPropagation();
        triggerToast('🛡️ Element inspection is disabled.');
        return false;
      }

      // Ctrl+U / Cmd+Opt+U (View Page Source)
      if (isCtrlOrCmd && (key === 'u' || code === 'KeyU')) {
        e.preventDefault();
        e.stopPropagation();
        triggerToast('🔒 View Source is disabled on this portal.');
        return false;
      }

      // Ctrl+S / Cmd+S (Save Page As HTML Complete)
      if (isCtrlOrCmd && (key === 's' || code === 'KeyS')) {
        e.preventDefault();
        e.stopPropagation();
        triggerToast('⚠️ Save Page As is disabled. All rights reserved.');
        return false;
      }

      // Ctrl+P / Cmd+P (Print / PDF Scraping)
      if (isCtrlOrCmd && (key === 'p' || code === 'KeyP')) {
        e.preventDefault();
        e.stopPropagation();
        triggerToast('⚠️ Document printing and PDF conversion is restricted.');
        return false;
      }
    };

    // 3. Disable Dragging of Images & Assets
    const handleDragStart = (e: DragEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'IMG' || target.tagName === 'A') {
        e.preventDefault();
      }
    };

    // 4. Console Watermark & Poisoning Protection
    const showConsoleWarning = () => {
      try {
        console.clear();
        console.log(
          '%c🛑 STOP! PROTECTED SYSTEM',
          'color: #ef4444; font-size: 32px; font-weight: 900; -webkit-text-stroke: 1px black; padding: 6px;'
        );
        console.log(
          '%cMuhammad Saqib — Saqib Visuals Hub (Copyright © 2026)\nAll source code, components, pricing structures, and assets are strictly proprietary.\nUnauthorized scraping, copying, reverse-engineering, or ripping will be permanently blocked.',
          'color: #f472b6; font-size: 14px; font-weight: bold; line-height: 1.5;'
        );
      } catch {}
    };

    showConsoleWarning();

    // 5. Active Anti-Debugging Trap (Halts unauthorized debuggers if opened)
    const debugTrap = setInterval(() => {
      if (process.env.NODE_ENV === 'production') {
        const startTime = performance.now();
        // Dynamic evaluation to prevent static bundler stripping
        const testFunc = new Function('debugger');
        testFunc();
        const endTime = performance.now();
        // If debugger paused execution for more than 100ms
        if (endTime - startTime > 100) {
          triggerToast('⚠️ Debugger halt detected. Session protected.');
          showConsoleWarning();
        }
      }
    }, 2000);

    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('dragstart', handleDragStart);

    return () => {
      clearInterval(debugTrap);
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('dragstart', handleDragStart);
    };
  }, [isAdminRoute]);

  const triggerToast = (msg: string) => {
    setWarningToast(msg);
    setTimeout(() => {
      setWarningToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  if (!warningToast || isAdminRoute) return null;

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[99999] pointer-events-none transition-all duration-300 animate-in fade-in slide-in-from-bottom-4">
      <div className="bg-slate-950/90 text-white border border-rose-500/40 shadow-2xl shadow-rose-950/80 px-5 py-3 rounded-2xl backdrop-blur-xl flex items-center gap-3 text-xs font-black">
        <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping shrink-0" />
        <span>{warningToast}</span>
      </div>
    </div>
  );
}
