import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Navbar } from './components/Navbar';
import { ItemCard } from './components/ItemCard';
import { InputBar } from './components/InputBar';
import { DropZoneOverlay } from './components/DropZoneOverlay';
import { ConnectionModal } from './components/ConnectionModal';
import { Lightbox } from './components/Lightbox';

import { useWebSocket } from './hooks/useWebSocket';
import { getDeviceName, setDeviceName } from './utils/device';
import { 
  fetchItems, 
  sendText, 
  uploadFile, 
  deleteItem, 
  batchDeleteItems,
  fetchNetworkInfo 
} from './utils/api';
import { buildSharedText } from './utils/formatters';
import { Inbox, Trash2, X, Loader2 } from 'lucide-react';

let isClaimingShare = false;

export function App() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [networkInfo, setNetworkInfo] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [deviceName, setDeviceNameState] = useState(() => getDeviceName());
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [isDeleting, setIsDeleting] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);

  const bottomRef = useRef(null);
  const topSentinelRef = useRef(null);
  const isFirstLoad = useRef(true);

  // Silky smooth scroll to bottom helper ensuring content clears the fixed input bar
  const scrollToBottom = useCallback((smooth = true) => {
    const performScroll = () => {
      window.scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto'
      });
    };

    requestAnimationFrame(performScroll);
    setTimeout(performScroll, 50);
    setTimeout(performScroll, 160);
  }, []);

  // Track window scroll to display the "Back to Bottom" button when scrolled up
  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.innerHeight + window.scrollY;
      const distanceFromBottom = document.documentElement.scrollHeight - scrollPosition;
      setShowScrollBottom(distanceFromBottom > 220);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // WebSocket Handlers: Append new items to the bottom and smooth-scroll
  const handleNewItem = useCallback((newItem) => {
    setItems((prev) => {
      if (prev.some((item) => item.id === newItem.id)) return prev;
      return [...prev, newItem];
    });

    // If sent from this device, ALWAYS smoothly scroll to bottom!
    if (newItem.sender_device === deviceName) {
      scrollToBottom(true);
    } else {
      // If another peer sent it, scroll down only if user is already near bottom
      const scrollPosition = window.innerHeight + window.scrollY;
      const distanceFromBottom = document.documentElement.scrollHeight - scrollPosition;
      if (distanceFromBottom < 350) {
        scrollToBottom(true);
      }
    }
  }, [deviceName, scrollToBottom]);

  const handleDeleteItemWs = useCallback((deletedId) => {
    setItems((prev) => prev.filter((item) => item.id !== deletedId));
    setSelectedIds((prev) => {
      if (!prev.has(deletedId)) return prev;
      const next = new Set(prev);
      next.delete(deletedId);
      return next;
    });
  }, []);

  // Multi-Selection Handlers
  const handleToggleSelect = useCallback((id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const handleToggleSelectAll = useCallback(() => {
    if (selectedIds.size === items.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((i) => i.id)));
    }
  }, [items, selectedIds.size]);

  const handleBatchDelete = useCallback(async () => {
    if (selectedIds.size === 0 || isDeleting) return;
    const idsToDelete = Array.from(selectedIds);
    setIsDeleting(true);
    try {
      await batchDeleteItems(idsToDelete);
      setItems((prev) => prev.filter((item) => !selectedIds.has(item.id)));
      setSelectedIds(new Set());
    } catch (err) {
      alert('Failed to delete selected items: ' + err.message);
    } finally {
      setIsDeleting(false);
    }
  }, [selectedIds, isDeleting]);

  // Pressing Escape exits multi-selection
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && selectedIds.size > 0) {
        setSelectedIds(new Set());
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIds.size]);

  const { isConnected, peerCount } = useWebSocket({
    onNewItem: handleNewItem,
    onDeleteItem: handleDeleteItemWs
  });

  // Load initial batch of items from backend (latest 50 items)
  const loadItems = useCallback(async () => {
    try {
      const data = await fetchItems({ search, type: 'all', limit: 50 });
      setItems(data.items || []);
      setHasMore(Boolean(data.hasMore));
    } catch (err) {
      console.error('Failed to load items:', err);
    }
  }, [search]);

  // Load earlier/older items when scrolling up
  const loadOlderItems = useCallback(async () => {
    if (isLoadingOlder || !hasMore || items.length === 0) return;
    const oldestTimestamp = items[0]?.created_at;
    if (!oldestTimestamp) return;

    setIsLoadingOlder(true);
    const prevScrollHeight = document.documentElement.scrollHeight;
    const prevScrollTop = window.scrollY || document.documentElement.scrollTop;

    try {
      const data = await fetchItems({
        search,
        type: 'all',
        limit: 50,
        before: oldestTimestamp
      });

      if (data.items && data.items.length > 0) {
        setItems((prev) => {
          const existingIds = new Set(prev.map((i) => i.id));
          const newUniqueOlder = data.items.filter((i) => !existingIds.has(i.id));
          return [...newUniqueOlder, ...prev];
        });
        setHasMore(Boolean(data.hasMore));

        // Maintain exact scroll position without jumping
        requestAnimationFrame(() => {
          const newScrollHeight = document.documentElement.scrollHeight;
          const heightDiff = newScrollHeight - prevScrollHeight;
          window.scrollTo({
            top: prevScrollTop + heightDiff,
            behavior: 'instant'
          });
        });
      } else {
        setHasMore(false);
      }
    } catch (err) {
      console.error('Failed to load older items:', err);
    } finally {
      setIsLoadingOlder(false);
    }
  }, [isLoadingOlder, hasMore, items, search]);

  // Infinite scroll trigger: automatically load earlier history when user scrolls near top
  useEffect(() => {
    const sentinel = topSentinelRef.current;
    if (!sentinel || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoadingOlder && !isFirstLoad.current) {
          loadOlderItems();
        }
      },
      { rootMargin: '250px 0px 0px 0px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, isLoadingOlder, loadOlderItems]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  // Initial load scroll
  useEffect(() => {
    if (items.length > 0 && isFirstLoad.current) {
      scrollToBottom(false);
      isFirstLoad.current = false;
    }
  }, [items, scrollToBottom]);

  // Load network info on mount
  useEffect(() => {
    fetchNetworkInfo()
      .then(setNetworkInfo)
      .catch((err) => console.error('Failed to load network info:', err));
  }, []);

  // Process incoming OS / WhatsApp "Share via InstaShare" intent payload
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('share_error') === '1') {
      window.history.replaceState({}, '', '/');
      return;
    }
    if (params.get('shared') !== '1' || isClaimingShare) return;

    isClaimingShare = true;
    window.history.replaceState({}, '', '/');

    (async () => {
      if (!('caches' in window)) return;
      try {
        const cache = await caches.open('instashare-share-temp');
        const metaRes = await cache.match('/__shared_meta.json');
        if (!metaRes) return;

        const meta = await metaRes.json();
        const sharedFiles = [];

        if (Array.isArray(meta.files)) {
          for (const fileInfo of meta.files) {
            const fileRes = await cache.match(fileInfo.key);
            if (fileRes) {
              const blob = await fileRes.blob();
              sharedFiles.push(
                new File([blob], fileInfo.name, {
                  type: fileInfo.type || blob.type || 'application/octet-stream'
                })
              );
            }
          }
        }

        // Clear temporary cache immediately so it can never double-upload
        await caches.delete('instashare-share-temp');

        const sharedText = buildSharedText({
          title: meta.title,
          text: meta.text,
          url: meta.url,
          fileNames: sharedFiles.map((f) => f.name)
        });

        setIsUploading(true);
        const createdItems = [];

        for (const file of sharedFiles) {
          const res = await uploadFile(file, deviceName);
          if (res?.item) createdItems.push(res.item);
        }

        if (sharedText) {
          const res = await sendText(sharedText, deviceName);
          if (res?.item) createdItems.push(res.item);
        }

        if (createdItems.length > 0) {
          setItems((prev) => {
            const existingIds = new Set(prev.map((i) => i.id));
            const fresh = createdItems.filter((i) => !existingIds.has(i.id));
            return fresh.length > 0 ? [...prev, ...fresh] : prev;
          });
          scrollToBottom(true);
        }
      } catch (err) {
        console.error('Failed to process shared items:', err);
        alert('Failed to receive shared content: ' + err.message);
      } finally {
        setIsUploading(false);
        isClaimingShare = false;
      }
    })();
  }, [deviceName, scrollToBottom]);

  // Send Text Note with guaranteed smooth scroll
  const handleSendText = async (text) => {
    try {
      scrollToBottom(true);
      await sendText(text, deviceName);
      scrollToBottom(true);
    } catch (err) {
      alert('Failed to send text: ' + err.message);
    }
  };

  // Upload Files with guaranteed smooth scroll
  const handleUploadFiles = async (files) => {
    if (!files || files.length === 0) return;
    setIsUploading(true);
    scrollToBottom(true);
    try {
      for (const file of files) {
        await uploadFile(file, deviceName);
        scrollToBottom(true);
      }
    } catch (err) {
      alert('Failed to upload file: ' + err.message);
    } finally {
      setIsUploading(false);
      scrollToBottom(true);
    }
  };

  // Send Audio Note with guaranteed smooth scroll
  const handleSendAudio = async (audioFile) => {
    setIsUploading(true);
    scrollToBottom(true);
    try {
      await uploadFile(audioFile, deviceName);
      scrollToBottom(true);
    } catch (err) {
      alert('Failed to send audio note: ' + err.message);
    } finally {
      setIsUploading(false);
      scrollToBottom(true);
    }
  };

  // Delete Item
  const handleDeleteItem = async (id) => {
    try {
      await deleteItem(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      setSelectedIds((prev) => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    } catch (err) {
      alert('Failed to delete item: ' + err.message);
    }
  };

  // Global Drag and Drop Handlers & Global Paste
  useEffect(() => {
    let dragCounter = 0;

    const handleDragEnter = (e) => {
      e.preventDefault();
      dragCounter++;
      if (e.dataTransfer?.items && e.dataTransfer.items.length > 0) {
        setIsDragging(true);
      }
    };

    const handleDragLeave = (e) => {
      e.preventDefault();
      dragCounter--;
      if (dragCounter <= 0) {
        setIsDragging(false);
        dragCounter = 0;
      }
    };

    const handleDragOver = (e) => {
      e.preventDefault();
    };

    const handleDrop = (e) => {
      e.preventDefault();
      setIsDragging(false);
      dragCounter = 0;
      const droppedFiles = e.dataTransfer?.files;
      if (droppedFiles && droppedFiles.length > 0) {
        handleUploadFiles(Array.from(droppedFiles));
      }
    };

    const handleWindowPaste = (e) => {
      // Don't intercept if user pasted inside input or textarea (handled locally)
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return;
      const items = e.clipboardData?.items;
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
        handleUploadFiles(imageFiles);
      }
    };

    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('drop', handleDrop);
    window.addEventListener('paste', handleWindowPaste);

    return () => {
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('drop', handleDrop);
      window.removeEventListener('paste', handleWindowPaste);
    };
  }, [deviceName]);

  return (
    <div className="min-h-screen flex flex-col bg-black text-zinc-100 selection:bg-white/20 selection:text-white relative">
      {/* WhatsApp-style subtle icon doodle wallpaper */}
      <div 
        className="fixed inset-0 pointer-events-none bg-whatsapp-doodle opacity-[0.11] z-0 select-none" 
        aria-hidden="true" 
      />

      {/* Drop Zone Overlay */}
      <DropZoneOverlay isDragging={isDragging} />

      {/* Connection QR Modal */}
      <ConnectionModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        networkInfo={networkInfo}
      />

      {/* Lightbox Modal */}
      <Lightbox
        image={lightboxImage}
        onClose={() => setLightboxImage(null)}
      />

      {/* Top Header: Multi-Selection Action Bar OR Minimal Navbar */}
      {selectedIds.size > 0 ? (
        <header className="sticky top-0 z-40 w-full glass-panel border-b border-zinc-800 pt-safe animate-fadeIn">
          <div className="max-w-3xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
            {/* Left: Close Selection X + Number Only */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleClearSelection}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors active:scale-95"
                title="Cancel selection (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
              <span className="font-bold text-base text-white tracking-tight">
                {selectedIds.size}
              </span>
            </div>

            {/* Right: Select All + Delete Button */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleSelectAll}
                className="px-3 py-1.5 rounded-xl text-xs font-medium text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors"
              >
                {selectedIds.size === items.length ? 'Deselect All' : 'Select All'}
              </button>

              <button
                type="button"
                onClick={handleBatchDelete}
                disabled={isDeleting}
                className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-95 text-white shadow-lg shadow-rose-950/50 transition-all disabled:opacity-50 flex items-center justify-center"
                title="Delete selected"
              >
                {isDeleting ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  <Trash2 className="w-4 h-4 text-white" />
                )}
              </button>
            </div>
          </div>
        </header>
      ) : (
        <Navbar
          onOpenConnectModal={() => setIsConnectModalOpen(true)}
        />
      )}

      {/* WhatsApp-style Chronological Chat/File Feed */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 pt-4 pb-20 sm:pb-24 relative z-10">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center min-h-[50vh] text-center p-6">
            <div className="w-14 h-14 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-center text-zinc-500 mb-3 shadow-inner">
              <Inbox className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-zinc-200 mb-1">
              {search ? 'No matches found' : 'No transfers yet'}
            </h3>
            <p className="text-xs text-zinc-400 max-w-xs mb-5 leading-relaxed">
              {search 
                ? `No items found matching "${search}". Try another keyword or clear search.`
                : 'Drop in files, images, voice notes or text to share between your phone and laptop.'
              }
            </p>
            {!search && (
              <button
                onClick={() => setIsConnectModalOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white hover:bg-zinc-200 text-black text-xs font-semibold shadow-md active:scale-95 transition-all"
              >
                <span>Pair Phone</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* Top infinite scroll sentinel & loading indicator */}
            <div ref={topSentinelRef} className="h-1 w-full pointer-events-none" />

            {isLoadingOlder && (
              <div className="flex items-center justify-center py-2.5 animate-fadeIn">
                <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />
              </div>
            )}

            {!hasMore && items.length > 20 && (
              <div className="text-center py-2.5 text-[10px] font-mono text-zinc-600 select-none">
                Beginning of shared history
              </div>
            )}

            {items.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                onDelete={handleDeleteItem}
                onImageClick={(url, name) => setLightboxImage({ url, name })}
                isSelectionMode={selectedIds.size > 0}
                isSelected={selectedIds.has(item.id)}
                onToggleSelect={handleToggleSelect}
              />
            ))}
            {/* Scroll anchor */}
            <div ref={bottomRef} className="h-0 w-full pointer-events-none" />
          </div>
        )}
      </main>

      {/* Fixed Bottom Input Bar (hidden during active multi-selection) */}
      {selectedIds.size === 0 && (
        <InputBar
          onSendText={handleSendText}
          onUploadFiles={handleUploadFiles}
          onSendAudio={handleSendAudio}
          isUploading={isUploading}
          showScrollBottom={showScrollBottom}
          onScrollToBottom={() => scrollToBottom(true)}
          search={search}
          onSearchChange={setSearch}
        />
      )}
    </div>
  );
}
