import React from 'react';
import { QrCode } from 'lucide-react';

export function Navbar({ onOpenConnectModal }) {
  return (
    <header className="sticky top-0 z-30 w-full glass-panel border-b border-zinc-800/80 pt-safe">
      <div className="max-w-3xl mx-auto px-4 py-2.5">
        {/* Single Minimalist Header Bar */}
        <div className="flex items-center justify-between gap-3">
          {/* Logo & Brand Name */}
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-white text-black flex items-center justify-center font-black shadow-md shrink-0">
              <svg className="w-3.5 h-3.5 text-black" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2v20M17 7l-5-5-5 5"/>
              </svg>
            </div>
            <span className="font-bold text-sm tracking-tight text-white">InstaShare</span>
          </div>

          {/* Right Action: Connect QR Button */}
          <button
            onClick={onOpenConnectModal}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-xs font-medium text-zinc-200 hover:text-white transition-all active:scale-95"
            title="Connect phone or laptop"
          >
            <QrCode className="w-3.5 h-3.5 text-zinc-300" />
            <span>Connect</span>
          </button>
        </div>
      </div>
    </header>
  );
}
