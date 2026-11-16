import React, { useRef } from 'react';
import { Copy, Download, Trash2, Check, CheckSquare } from 'lucide-react';

export function ContextMenu({ x, y, item, onClose, onCopy, onDelete, onSelect, copied }) {
  const menuRef = useRef(null);

  // Keep menu comfortably inside the screen boundaries
  const clampedX = Math.min(Math.max(16, x), window.innerWidth - 180);
  const clampedY = Math.min(Math.max(16, y), window.innerHeight - 180);

  const fileUrl = item.filename ? `/api/uploads/${item.filename}` : null;

  const copyLabel = item.type === 'text' 
    ? 'Copy Text' 
    : (item.type === 'image' ? 'Copy Image' : 'Copy Link');

  return (
    <>
      {/* Fullscreen transparent backdrop that catches outside taps without premature dismissal */}
      <div 
        className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] transition-opacity animate-fadeIn"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        onTouchEnd={(e) => {
          e.stopPropagation();
          onClose();
        }}
      />

      <div
        ref={menuRef}
        style={{ top: clampedY, left: clampedX }}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        className="fixed z-50 min-w-[160px] bg-zinc-900/95 border border-zinc-700/80 rounded-2xl shadow-2xl p-1.5 backdrop-blur-xl animate-fadeIn text-xs flex flex-col gap-0.5 select-none"
      >
        {/* Copy Option */}
        <button
          type="button"
          onClick={() => { onCopy(); onClose(); }}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors w-full text-left font-medium active:scale-95"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copyLabel}</span>
        </button>

        {/* Download Option */}
        {fileUrl && (
          <a
            href={fileUrl}
            download={item.original_name || 'download'}
            onClick={onClose}
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors w-full text-left font-medium active:scale-95"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </a>
        )}

        {/* Select Option */}
        {onSelect && (
          <button
            type="button"
            onClick={() => { onSelect(); onClose(); }}
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors w-full text-left font-medium active:scale-95"
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Select</span>
          </button>
        )}

        <div className="h-[1px] bg-zinc-800/80 my-0.5" />

        {/* Delete Option */}
        <button
          type="button"
          onClick={() => { onDelete(item.id); onClose(); }}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors w-full text-left font-medium active:scale-95"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete</span>
        </button>
      </div>
    </>
  );
}
