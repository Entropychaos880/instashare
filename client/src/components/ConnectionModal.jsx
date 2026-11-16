import React, { useState } from 'react';
import { X, ShieldCheck, Wifi, Copy, Check, Smartphone } from 'lucide-react';

export function ConnectionModal({ isOpen, onClose, networkInfo }) {
  const [activeTab, setActiveTab] = useState('tailscale'); // 'tailscale' | 'local'
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const currentOption = activeTab === 'tailscale' 
    ? (networkInfo?.primaryTailscale || networkInfo?.primaryLocal) 
    : (networkInfo?.primaryLocal || networkInfo?.primaryTailscale);

  const targetUrl = currentOption?.url || window.location.origin;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy URL:', err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-md rounded-3xl bg-zinc-950 border border-zinc-800 shadow-2xl p-6 overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-zinc-900 text-white border border-zinc-800">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Connect Your Phone</h3>
              <p className="text-xs text-zinc-400">Scan QR code or open URL on mobile</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Network Mode Switcher */}
        <div className="flex gap-2 mt-5 p-1 rounded-xl bg-zinc-900 border border-zinc-800">
          <button
            onClick={() => setActiveTab('tailscale')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'tailscale'
                ? 'bg-white text-black font-semibold shadow-md'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Tailscale</span>
            {networkInfo?.primaryTailscale && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('local')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'local'
                ? 'bg-white text-black font-semibold shadow-md'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Wifi className="w-4 h-4" />
            <span>Local Wi-Fi</span>
            {networkInfo?.primaryLocal && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            )}
          </button>
        </div>

        {/* QR Code Presentation */}
        <div className="mt-5 flex flex-col items-center">
          <div className="p-3.5 bg-white rounded-2xl shadow-2xl flex items-center justify-center">
            {currentOption?.qr ? (
              <img
                src={currentOption.qr}
                alt="Connection QR Code"
                className="w-52 h-52 block"
              />
            ) : (
              <div className="w-52 h-52 flex items-center justify-center text-zinc-500 text-xs font-mono">
                Generating QR...
              </div>
            )}
          </div>

          {/* Connection URL Bar */}
          <div className="w-full mt-4 flex items-center gap-2 p-2 rounded-xl bg-zinc-900 border border-zinc-800">
            <span className="flex-1 font-mono text-xs text-zinc-200 px-2 truncate select-all">
              {targetUrl}
            </span>
            <button
              onClick={handleCopyUrl}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-white transition-colors shrink-0"
              title="Copy URL"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          {/* Context tip */}
          <p className="mt-4 text-xs text-zinc-400 text-center leading-relaxed">
            {activeTab === 'tailscale' ? (
              <>
                🔒 Connects securely across any network using <strong>Tailscale VPN</strong>. Perfect when your phone is on cellular data or outside home Wi-Fi.
              </>
            ) : (
              <>
                📶 Fast direct transfers when your phone and laptop are on the <strong>same Wi-Fi or Hotspot</strong>.
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
