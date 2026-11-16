import React, { useState, useRef } from 'react';
import { 
  Play, 
  Pause, 
  File, 
  FileCode, 
  FileArchive, 
  ExternalLink,
  Check
} from 'lucide-react';
import { formatBytes, formatTime, formatDuration, isUrl } from '../utils/formatters';
import { ContextMenu } from './ContextMenu';

export function ItemCard({ 
  item, 
  onDelete, 
  onImageClick,
  isSelectionMode,
  isSelected,
  onToggleSelect
}) {
  const [copied, setCopied] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [contextMenu, setContextMenu] = useState(null);

  const audioRef = useRef(null);
  const longPressTimer = useRef(null);
  const touchStartPos = useRef({ x: 0, y: 0 });

  const fileUrl = item.filename ? `/api/uploads/${item.filename}` : null;

  // Copy image binary, text, or link to clipboard
  const handleCopy = async () => {
    try {
      if (item.type === 'text') {
        await navigator.clipboard.writeText(item.content);
      } else if (item.type === 'image' && fileUrl) {
        const res = await fetch(fileUrl);
        const blob = await res.blob();

        let pngBlob = blob;
        if (blob.type !== 'image/png') {
          pngBlob = await new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              const canvas = document.createElement('canvas');
              canvas.width = img.naturalWidth;
              canvas.height = img.naturalHeight;
              const ctx = canvas.getContext('2d');
              ctx.drawImage(img, 0, 0);
              canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Conversion failed'))), 'image/png');
            };
            img.onerror = reject;
            img.src = URL.createObjectURL(blob);
          });
        }

        if (navigator.clipboard && window.ClipboardItem) {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': pngBlob })
          ]);
        } else {
          await navigator.clipboard.writeText(window.location.origin + fileUrl);
        }
      } else {
        await navigator.clipboard.writeText(window.location.origin + fileUrl);
      }

      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.warn('Image binary copy failed, falling back to link:', err);
      if (fileUrl) {
        try {
          await navigator.clipboard.writeText(window.location.origin + fileUrl);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch (_) {}
      }
    }
  };

  // Right-click desktop handler
  const handleContextMenu = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isSelectionMode) {
      onToggleSelect?.(item.id);
      return;
    }
    setContextMenu({ x: e.clientX, y: e.clientY });
  };

  // Phone long-press handlers
  const handleTouchStart = (e) => {
    if (isSelectionMode) return;
    const touch = e.touches[0];
    touchStartPos.current = { x: touch.clientX, y: touch.clientY };
    longPressTimer.current = setTimeout(() => {
      if (navigator.vibrate) navigator.vibrate(35);
      setContextMenu({ x: touch.clientX, y: touch.clientY });
    }, 450);
  };

  const handleTouchMove = (e) => {
    if (!longPressTimer.current) return;
    const touch = e.touches[0];
    const dist = Math.hypot(
      touch.clientX - touchStartPos.current.x,
      touch.clientY - touchStartPos.current.y
    );
    if (dist > 10) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleTouchEnd = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  // Card click interceptor for multi-selection mode
  const handleCardClick = (e, defaultAction) => {
    if (isSelectionMode) {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      onToggleSelect?.(item.id);
      return;
    }
    if (defaultAction) {
      defaultAction();
    }
  };

  // Checkbox pill indicator shown during selection mode
  const renderSelectionIndicator = () => {
    if (!isSelectionMode) return null;
    return (
      <div className="absolute top-2.5 right-2.5 z-20 pointer-events-none animate-fadeIn transition-transform">
        {isSelected ? (
          <div className="w-5 h-5 rounded-full bg-white text-black flex items-center justify-center shadow-lg ring-2 ring-white">
            <Check className="w-3.5 h-3.5 stroke-[3] text-black" />
          </div>
        ) : (
          <div className="w-5 h-5 rounded-full border-2 border-zinc-500/80 bg-zinc-950/70 backdrop-blur-sm" />
        )}
      </div>
    );
  };

  // Audio playback controls
  const togglePlayAudio = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
  };

  const handleAudioTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleAudioLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
    }
  };

  const handleScrubAudio = (e) => {
    const time = Number(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  // ---------------- 1. IMAGE CARD (Just photo + overlaid bottom-right time) ----------------
  if (item.type === 'image' && fileUrl) {
    return (
      <>
        <div 
          onContextMenu={handleContextMenu}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onClick={(e) => handleCardClick(e, () => onImageClick(fileUrl, item.original_name))}
          className={`group relative rounded-2xl overflow-hidden shadow-xl cursor-pointer w-fit max-w-[85%] sm:max-w-md select-none transition-all animate-bubble ${
            isSelected
              ? 'ring-2 ring-white shadow-2xl scale-[0.99] brightness-105'
              : 'border border-zinc-800/80 hover:border-zinc-700'
          }`}
        >
          {renderSelectionIndicator()}

          <img
            src={fileUrl}
            alt={item.original_name || 'Shared photo'}
            className="w-auto h-auto max-h-[440px] rounded-2xl object-cover block"
            loading="lazy"
          />

          {/* Overlaid Bottom-Right Timestamp */}
          <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[10px] font-mono text-white/90 shadow-md pointer-events-none">
            {formatTime(item.created_at)}
          </div>
        </div>

        {contextMenu && (
          <ContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            item={item}
            onClose={() => setContextMenu(null)}
            onCopy={handleCopy}
            onDelete={onDelete}
            onSelect={() => onToggleSelect?.(item.id)}
            copied={copied}
          />
        )}
      </>
    );
  }

  // ---------------- 2. VOICE NOTE BUBBLE (WhatsApp-style: player + duration & time only) ----------------
  if (item.type === 'audio' && fileUrl) {
    return (
      <>
        <div
          onContextMenu={handleContextMenu}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onClick={(e) => isSelectionMode && handleCardClick(e)}
          className={`group relative rounded-2xl p-2.5 sm:p-3 shadow-xl w-fit min-w-[240px] sm:min-w-[280px] max-w-[88%] sm:max-w-sm select-none transition-all animate-bubble ${
            isSelectionMode ? 'cursor-pointer' : ''
          } ${
            isSelected
              ? 'ring-2 ring-white bg-zinc-800/90 shadow-2xl scale-[0.99]'
              : 'bg-zinc-950/80 border border-zinc-800/80 hover:border-zinc-700/80'
          }`}
        >
          {renderSelectionIndicator()}

          <audio
            ref={audioRef}
            src={fileUrl}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => { setIsPlaying(false); setCurrentTime(0); }}
            onTimeUpdate={handleAudioTimeUpdate}
            onLoadedMetadata={handleAudioLoadedMetadata}
            preload="metadata"
          />

          <div className="flex items-center gap-2.5">
            <button
              onClick={togglePlayAudio}
              className="w-9 h-9 rounded-full bg-white hover:bg-zinc-200 text-black flex items-center justify-center shrink-0 shadow-md active:scale-95 transition-all"
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5 fill-black text-black" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-black text-black ml-0.5" />
              )}
            </button>

            <div className="flex-1 min-w-0">
              <input
                type="range"
                min="0"
                max={duration || 100}
                value={currentTime}
                onChange={handleScrubAudio}
                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-white block"
              />
              <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 mt-1 pointer-events-none">
                <span>{formatDuration(isPlaying ? currentTime : (duration || 0))}</span>
                <span>{formatTime(item.created_at)}</span>
              </div>
            </div>
          </div>
        </div>

        {contextMenu && (
          <ContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            item={item}
            onClose={() => setContextMenu(null)}
            onCopy={handleCopy}
            onDelete={onDelete}
            onSelect={() => onToggleSelect?.(item.id)}
            copied={copied}
          />
        )}
      </>
    );
  }

  // ---------------- 3. DOCUMENT CARD (Matches exact preview card in uploaded screenshot) ----------------
  if (item.type === 'file' && fileUrl) {
    const ext = (item.original_name || '').split('.').pop().toUpperCase() || 'FILE';

    return (
      <>
        <div
          onContextMenu={handleContextMenu}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onClick={(e) => isSelectionMode && handleCardClick(e)}
          className={`group relative rounded-2xl overflow-hidden shadow-xl w-fit min-w-[260px] sm:min-w-[300px] max-w-[88%] sm:max-w-sm select-none transition-all animate-bubble ${
            isSelectionMode ? 'cursor-pointer' : ''
          } ${
            isSelected
              ? 'ring-2 ring-white bg-zinc-800/90 shadow-2xl scale-[0.99]'
              : 'bg-zinc-950/80 border border-zinc-800/80 hover:border-zinc-700/80'
          }`}
        >
          {renderSelectionIndicator()}

          <a
            href={fileUrl}
            download={item.original_name}
            onClick={(e) => {
              if (isSelectionMode) {
                e.preventDefault();
                onToggleSelect?.(item.id);
              }
            }}
            className="block"
          >
            {/* Top Document Preview Banner */}
            <div className="w-full h-28 bg-zinc-900/90 border-b border-zinc-800 flex items-center justify-center p-3 relative overflow-hidden group-hover:bg-zinc-800/60 transition-colors">
              <div className="w-24 h-20 bg-zinc-950 rounded-lg border border-zinc-800 p-2 flex flex-col justify-between shadow-lg">
                <div className="flex items-center justify-between border-b border-zinc-800/80 pb-1">
                  <File className="w-3.5 h-3.5 text-zinc-300" />
                  <span className="text-[8px] font-bold font-mono text-zinc-400 uppercase">
                    {ext.slice(0, 4)}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="w-full h-1 bg-zinc-800 rounded-full" />
                  <div className="w-4/5 h-1 bg-zinc-800/80 rounded-full" />
                  <div className="w-3/5 h-1 bg-zinc-800/60 rounded-full" />
                </div>
              </div>
            </div>

            {/* Document Details Body */}
            <div className="p-3">
              <p className="text-sm font-semibold text-zinc-100 group-hover:text-white transition-colors break-words line-clamp-2 leading-snug" title={item.original_name}>
                {item.original_name}
              </p>

              <div className="flex items-center justify-between mt-2 pt-0.5">
                <span className="text-xs text-zinc-500 font-mono">
                  {formatBytes(item.size)} • {ext}
                </span>
                <span className="text-[10px] font-mono text-zinc-500 pointer-events-none">
                  {formatTime(item.created_at)}
                </span>
              </div>
            </div>
          </a>
        </div>

        {contextMenu && (
          <ContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            item={item}
            onClose={() => setContextMenu(null)}
            onCopy={handleCopy}
            onDelete={onDelete}
            onSelect={() => onToggleSelect?.(item.id)}
            copied={copied}
          />
        )}
      </>
    );
  }

  // ---------------- 4. TEXT & LINK BUBBLE ----------------
  return (
    <>
      <div 
        onContextMenu={handleContextMenu}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={(e) => isSelectionMode && handleCardClick(e)}
        className={`group relative rounded-2xl p-3 shadow-xl w-fit min-w-[140px] max-w-[88%] sm:max-w-md select-none transition-all animate-bubble ${
          isSelectionMode ? 'cursor-pointer' : ''
        } ${
          isSelected
            ? 'ring-2 ring-white bg-zinc-800/90 shadow-2xl scale-[0.99]'
            : 'bg-zinc-950/80 border border-zinc-800/80 hover:border-zinc-700/80'
        }`}
      >
        {renderSelectionIndicator()}

        {isUrl(item.content) ? (
          <div className="flex items-center justify-between gap-3 p-2 rounded-xl bg-zinc-900/60 border border-zinc-800">
            <a
              href={item.content}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (isSelectionMode) {
                  e.preventDefault();
                  onToggleSelect?.(item.id);
                }
              }}
              className="text-white hover:text-zinc-300 font-mono text-xs break-all underline underline-offset-4 flex-1 select-text"
            >
              {item.content}
            </a>
            <a
              href={item.content}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        ) : (
          <div className="text-zinc-100 text-sm leading-relaxed whitespace-pre-wrap font-sans break-words select-text">
            {item.content}
          </div>
        )}

        {/* Bottom Right Timestamp */}
        <div className="flex justify-end mt-1 pointer-events-none">
          <span className="text-[10px] font-mono text-zinc-500 select-none">
            {formatTime(item.created_at)}
          </span>
        </div>
      </div>

      {/* Floating Context Tooltip / Menu on Right-Click or Long-Press */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          item={item}
          onClose={() => setContextMenu(null)}
          onCopy={handleCopy}
          onDelete={onDelete}
          onSelect={() => onToggleSelect?.(item.id)}
          copied={copied}
        />
      )}
    </>
  );
}
