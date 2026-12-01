import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import multipart from '@fastify/multipart';
import fastifyWebsocket from '@fastify/websocket';
import path from 'node:path';
import fs from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { nanoid } from 'nanoid';
import mime from 'mime-types';
import QRCode from 'qrcode';

import { dbService } from './db.js';
import { getNetworkInfo } from './network.js';
import { setupWebSocket, broadcast } from './websocket.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'data/uploads');
const CLIENT_DIST = path.resolve(ROOT_DIR, 'client/dist');

// Ensure upload directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const fastify = Fastify({
  logger: false,
  bodyLimit: 10 * 1024 * 1024 // 10MB for text payloads
});

// Enable CORS
await fastify.register(cors, {
  origin: true,
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS']
});

// Register WebSockets
await fastify.register(fastifyWebsocket);
setupWebSocket(fastify);

// Register Multipart for streaming uploads (supports files up to 50GB without memory overload)
await fastify.register(multipart, {
  limits: {
    fileSize: 50 * 1024 * 1024 * 1024 // 50GB limit
  }
});

// Serve uploaded files
await fastify.register(fastifyStatic, {
  root: UPLOADS_DIR,
  prefix: '/api/uploads/',
  decorateReply: false,
  setHeaders: (res, path) => {
    // Support range requests for audio and video scrubbing
    res.setHeader('Accept-Ranges', 'bytes');
  }
});

// Serve client frontend if built
if (fs.existsSync(CLIENT_DIST)) {
  await fastify.register(fastifyStatic, {
    root: CLIENT_DIST,
    prefix: '/',
    decorateReply: false
  });
}

// ---------------- REST API ROUTES ----------------

// Get items with search, filter, and pagination
fastify.get('/api/items', async (request, reply) => {
  const { search = '', type = 'all', limit = 50, before, offset = 0 } = request.query;
  const result = dbService.getItems({
    search: String(search),
    type: String(type),
    limit: Number(limit) || 50,
    before: before ? Number(before) : null,
    offset: Number(offset) || 0
  });
  return result;
});

// Add text item (notes, clipboard, links)
fastify.post('/api/items/text', async (request, reply) => {
  const { content, senderDevice = 'Browser' } = request.body || {};
  if (!content || !content.trim()) {
    return reply.status(400).send({ error: 'Content cannot be empty' });
  }

  const id = nanoid(10);
  const item = dbService.addItem({
    id,
    type: 'text',
    content: content.trim(),
    sender_device: senderDevice,
    created_at: Date.now()
  });

  broadcast('item:created', item);
  return { item };
});

/**
 * Stream a multipart file part directly to disk, persist to SQLite, and broadcast over WebSocket.
 */
async function saveStreamedFilePart(part, senderDevice) {
  const originalName = part.filename || 'untitled';
  const fileExt = path.extname(originalName) || '';
  const id = nanoid(10);
  const storedFileName = `${id}${fileExt}`;
  const savePath = path.join(UPLOADS_DIR, storedFileName);

  const writeStream = fs.createWriteStream(savePath);
  await pipeline(part.file, writeStream);

  const stat = fs.statSync(savePath);
  const detectedMime = part.mimetype || mime.lookup(originalName) || 'application/octet-stream';

  let itemType = 'file';
  if (detectedMime.startsWith('image/')) {
    itemType = 'image';
  } else if (detectedMime.startsWith('audio/')) {
    itemType = 'audio';
  }

  const item = dbService.addItem({
    id,
    type: itemType,
    filename: storedFileName,
    original_name: originalName,
    mime_type: detectedMime,
    size: stat.size,
    sender_device: senderDevice,
    created_at: Date.now()
  });

  broadcast('item:created', item);
  return item;
}

// Upload files (audio recordings, images, documents, videos, etc.)
// Uses streaming directly into a write stream -> minimal RAM consumption
fastify.post('/api/items/upload', async (request, reply) => {
  const parts = request.parts();
  let uploadedItem = null;
  let senderDevice = request.query?.senderDevice || 'Unknown';

  for await (const part of parts) {
    if (part.type === 'field') {
      if (part.fieldname === 'senderDevice' && part.value) {
        senderDevice = part.value;
      }
    } else if (part.type === 'file') {
      uploadedItem = await saveStreamedFilePart(part, senderDevice);
    }
  }

  if (!uploadedItem) {
    return reply.status(400).send({ error: 'No file received' });
  }

  return { item: uploadedItem };
});

// Fallback endpoint for Web Share Target POSTs if not intercepted by Service Worker
fastify.post('/share-target', async (request, reply) => {
  const parts = request.parts();
  const fields = { title: '', text: '', url: '' };
  const uploadedFiles = [];

  for await (const part of parts) {
    if (part.type === 'field') {
      if (part.fieldname in fields && part.value) {
        fields[part.fieldname] = String(part.value).trim();
      }
    } else if (part.type === 'file' && part.filename) {
      const item = await saveStreamedFilePart(part, 'Android Share');
      uploadedFiles.push(item);
    }
  }

  const fileNames = new Set(uploadedFiles.map((f) => (f.original_name || '').toLowerCase()));
  const textParts = [fields.title, fields.text, fields.url].filter(
    (v) => v && !fileNames.has(v.toLowerCase())
  );
  const combinedText = [...new Set(textParts)].join('\n').trim();

  if (combinedText && (uploadedFiles.length === 0 || fields.text || fields.url)) {
    const textItem = dbService.addItem({
      id: nanoid(10),
      type: 'text',
      content: combinedText,
      sender_device: 'Android Share',
      created_at: Date.now()
    });
    broadcast('item:created', textItem);
  }

  return reply.redirect(303, '/');
});

// Delete an item
fastify.delete('/api/items/:id', async (request, reply) => {
  const { id } = request.params;
  const item = dbService.getItemById(id);

  if (!item) {
    return reply.status(404).send({ error: 'Item not found' });
  }

  // Remove file from disk if it was a file/image/audio
  if (item.filename) {
    const filePath = path.join(UPLOADS_DIR, item.filename);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.error('Failed to remove file from disk:', err);
      }
    }
  }

  dbService.deleteItem(id);
  broadcast('item:deleted', { id });
  return { success: true, id };
});

// Batch delete items
fastify.post('/api/items/batch-delete', async (request, reply) => {
  const { ids = [] } = request.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    return reply.status(400).send({ error: 'No IDs provided' });
  }

  const deletedIds = [];
  for (const id of ids) {
    const item = dbService.getItemById(id);
    if (item) {
      if (item.filename) {
        const filePath = path.join(UPLOADS_DIR, item.filename);
        if (fs.existsSync(filePath)) {
          try {
            fs.unlinkSync(filePath);
          } catch (err) {
            console.error('Failed to remove file from disk:', err);
          }
        }
      }
      dbService.deleteItem(id);
      broadcast('item:deleted', { id });
      deletedIds.push(id);
    }
  }

  return { success: true, count: deletedIds.length, ids: deletedIds };
});

// Network information and QR codes (Tailscale & Local Wi-Fi)
fastify.get('/api/network-info', async (request, reply) => {
  const port = fastify.server.address().port || 5050;
  const info = await getNetworkInfo(port);
  return info;
});

// Client SPA fallback
fastify.setNotFoundHandler((request, reply) => {
  if (request.url.startsWith('/api')) {
    return reply.status(404).send({ error: 'Not found' });
  }
  const indexHtml = path.join(CLIENT_DIST, 'index.html');
  if (fs.existsSync(indexHtml)) {
    return reply.sendFile('index.html', CLIENT_DIST);
  }
  return reply.status(404).send({ error: 'Frontend not yet built. Run npm run build:client first.' });
});

// Start the server
const PORT = process.env.PORT || 5050;
const HOST = '0.0.0.0'; // Bind to all interfaces (Tailscale, Wi-Fi, Ethernet, localhost)

try {
  await fastify.listen({ port: PORT, host: HOST });
  const networkInfo = await getNetworkInfo(PORT);

  console.log('\n=============================================================');
  console.log('⚡ INSTASHARE IS RUNNING (Optimized & Minimalist)');
  console.log('=============================================================');
  console.log(`💻 Local Machine:       http://localhost:${PORT}`);
  if (networkInfo.primaryLocal) {
    console.log(`📶 Local Wi-Fi / LAN:   ${networkInfo.primaryLocal.url}`);
  }
  if (networkInfo.primaryTailscale) {
    console.log(`🔒 Tailscale Network:   ${networkInfo.primaryTailscale.url}`);
  }
  console.log('=============================================================');
  console.log('Scan the QR code in the browser or on terminal to connect your phone.\n');

  if (networkInfo.primaryTailscale || networkInfo.primaryLocal) {
    const qrTarget = networkInfo.primaryTailscale ? networkInfo.primaryTailscale.url : networkInfo.primaryLocal.url;
    try {
      QRCode.toString(qrTarget, { type: 'terminal', small: true }, (err, str) => {
        if (!err) console.log(str);
      });
    } catch (_) {}
  }
} catch (err) {
  fastify.log.error(err);
  process.exit(1);
}
