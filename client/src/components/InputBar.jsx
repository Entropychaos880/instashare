import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Paperclip, 
  Mic, 
  Trash2, 
  Check, 
  Loader2,
  ChevronDown,
  Search,
  X
} from 'lucide-react';
import { useAudioRecorder } from '../hooks/useAudioRecorder';
import { formatDuration } from '../utils/formatters';

export function InputBar({ 
  onSendText, 
  onUploadFiles, 
  onSendAudio, 
  isUploading,
  showScrollBottom,
  onScrollToBottom,
  search = '',
  onSearchChange
}) {
  const [text, setText] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const searchInputRef = useRef(null);

  const {
    isRecording,
    duration,
    startRecording,
    stopRecording,
    cancelRecording
  } = useAudioRecorder();

  const hasText = text.trim().length > 0;

  const handleOpenSearch = () => {
    setIsSearchOpen(true);
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 60);
  };

  const handleCloseSearch = () => {
    setIsSearchOpen(false);
    if (search) {
      onSearchChange?.('');
    }
  };

  // Close search with Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isSearchOpen) {
        handleCloseSearch();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchOpen, search]);

  // Handle typing & auto-resize without showing scrollbars
  const handleTextChange = (e) => {
    const val = e.target.value;
    setText(val);
    
    // Auto-adjust height smoothly
    const target = e.target;
    target.style.height = '24px';
    const newHeight = Math.min(target.scrollHeight, 120);
    target.style.height = `${Math.max(newHeight, 24)}px`;
  };

  // Handle pasting images from clipboard
  const handlePaste = (e) => {
    const clipboardData = e.clipboardData || window.clipboardData;
    if (!clipboardData) return;

    const items = clipboardData.items;
    if (!items) return;

    const imageFiles = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file && !imageFiles.some((f) => f.size === file.size)) {
          const ext = file.type.split('/')[1] || 'png';
          const timestamp = new Date().toISOString().slice(11, 19).replace(/:/g, '');
          const renamedFile = new File([file], `Pasted_Image_${timestamp}.${ext}`, { type: file.type });
          imageFiles.push(renamedFile);
        }
      }
    }

    if (imageFiles.length > 0) {
      e.preventDefault();
      e.stopPropagation(); // Stop event from bubbling to window listener
      onUploadFiles(imageFiles);
    }
  };

  // Send Text
  const handleTextSubmit = (e) => {
    if (e) e.preventDefault();
    if (!hasText || isUploading) return;
    onSendText(text.trim());
    setText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = '24px';
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleTextSubmit();
    }
  };

  // Trigger file dialog
  const handlePickFiles = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      onUploadFiles(Array.from(files));
      e.target.value = '';
    }
  };

  // Finish audio recording and send
  const handleFinishAudio = async () => {
    const recorded = await stopRecording();
    if (recorded && recorded.blob) {
      const extension = recorded.mimeType.includes('mp4') ? 'm4a' : 'webm';
      const file = new File(
        [recorded.blob], 
        `Voice_Note_${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.${extension}`, 
        { type: recorded.mimeType }
      );
      onSendAudio(file);
    }
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-20 pb-safe pointer-events-none">
      <div className="max-w-3xl mx-auto px-3 sm:px-4 pb-2 sm:pb-3">
        
        {/* Down to Bottom Button: Top center of the text box, no background */}
        {showScrollBottom && !isSearchOpen && (
          <div className="flex justify-center mb-1.5 pointer-events-auto animate-fadeIn">
            <button
              type="button"
              onClick={onScrollToBottom}
              className="p-1 text-zinc-400 hover:text-white transition-all active:scale-90"
              title="Scroll to latest"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Active Voice Recording UI */}
        {isRecording ? (
          <div className="flex items-center gap-2 pointer-events-auto animate-fadeIn">
            {/* Recording capsule */}
            <div className="flex-1 h-12 glass-panel rounded-full px-4 flex items-center justify-between border border-zinc-800 shadow-2xl shadow-black/80">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping"></span>
                <span className="font-mono text-sm font-semibold text-rose-400">
                  {formatDuration(duration)}
                </span>
                <span className="text-xs text-zinc-400 hidden sm:inline">Recording voice note...</span>
              </div>

              <button
                type="button"
                onClick={cancelRecording}
                className="p-1.5 rounded-full text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 transition-colors"
                title="Discard recording"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {/* Outside Send Audio Circle Button */}
            <button
              type="button"
              onClick={handleFinishAudio}
              className="w-12 h-12 rounded-full bg-white hover:bg-zinc-200 text-black flex items-center justify-center shrink-0 shadow-lg active:scale-95 transition-all"
              title="Send audio note"
            >
              <Check className="w-5 h-5 text-black" />
            </button>
          </div>
        ) : isSearchOpen ? (
          /* Animated Search Bar Morph (matches user's screenshot) */
          <div className="w-full h-12 glass-panel rounded-full px-4 border border-zinc-700/90 shadow-2xl shadow-black/90 flex items-center gap-3 pointer-events-auto animate-search-morph">
            <Search className="w-4 h-4 text-zinc-400 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => onSearchChange?.(e.target.value)}
              placeholder="Search transfers, notes, files..."
              className="flex-1 bg-transparent text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange?.('');
                  searchInputRef.current?.focus();
                }}
                className="p-1 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                title="Clear query"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={handleCloseSearch}
              className="px-3 py-1 rounded-full text-xs font-semibold text-zinc-300 hover:text-white hover:bg-zinc-800/90 transition-all active:scale-95 shrink-0"
            >
              Done
            </button>
          </div>
        ) : (
          /* Normal Input UI: Capsule + Outside Action Button (Mic <-> Send) */
          <form 
            onSubmit={handleTextSubmit} 
            className="flex items-end gap-2 pointer-events-auto animate-fadeIn"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />

            {/* The Text Box Capsule */}
            <div className="flex-1 min-h-[48px] glass-panel rounded-[24px] px-3 py-2 border border-zinc-800 shadow-2xl shadow-black/80 flex items-center gap-2 transition-all">
              {/* Attach File Button */}
              <button
                type="button"
                onClick={handlePickFiles}
                disabled={isUploading}
                className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800/80 active:scale-95 transition-all shrink-0"
                title="Attach files or photos"
              >
                {isUploading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  <Paperclip className="w-4 h-4" />
                )}
              </button>

              {/* Text Input Area with image paste support and NO scrollbar */}
              <div className="flex-1 min-w-0 flex items-center">
                <textarea
                  ref={textareaRef}
                  value={text}
                  onChange={handleTextChange}
                  onKeyDown={handleKeyDown}
                  onPaste={handlePaste}
                  onFocus={() => {
                    setTimeout(() => onScrollToBottom?.(), 100);
                    setTimeout(() => onScrollToBottom?.(), 280);
                  }}
                  rows={1}
                  placeholder="Drop or type anything..."
                  className="w-full bg-transparent text-zinc-100 text-sm placeholder-zinc-500/80 resize-none focus:outline-none py-1 leading-5 block outline-none border-none shadow-none no-scrollbar overflow-y-auto"
                  style={{
                    height: '24px'
                  }}
                />
              </div>

              {/* Search Icon Button inside the text box */}
              <button
                type="button"
                onClick={handleOpenSearch}
                className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800/80 active:scale-95 transition-all shrink-0"
                title="Search messages & files"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>

            {/* Outside Button: Converts between Mic and Send instantly */}
            {hasText ? (
              <button
                type="submit"
                disabled={isUploading}
                className="w-12 h-12 rounded-full bg-white hover:bg-zinc-200 text-black flex items-center justify-center shrink-0 shadow-lg active:scale-95 transition-all animate-fadeIn"
                title="Send note"
              >
                <Send className="w-5 h-5 fill-black text-black ml-0.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={startRecording}
                className="w-12 h-12 rounded-full bg-zinc-900 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800 text-white flex items-center justify-center shrink-0 shadow-lg active:scale-95 transition-all animate-fadeIn"
                title="Record voice note"
              >
                <Mic className="w-5 h-5 text-zinc-200" />
              </button>
            )}
          </form>
        )}

      </div>
    </div>
  );
}
