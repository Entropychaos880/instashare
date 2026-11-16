import React from 'react';
import { UploadCloud } from 'lucide-react';

export function DropZoneOverlay({ isDragging }) {
  if (!isDragging) return null;

  return (
    <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center p-6 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-lg p-10 rounded-3xl border-2 border-dashed border-zinc-500 bg-zinc-950/80 flex flex-col items-center justify-center text-center shadow-2xl">
        <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 text-white flex items-center justify-center mb-4 animate-bounce">
          <UploadCloud className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-bold text-white mb-1">Drop to Share Instantly</h3>
        <p className="text-sm text-zinc-400">
          Release your files or images to stream them directly to your devices.
        </p>
      </div>
    </div>
  );
}
