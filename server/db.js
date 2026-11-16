import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../data');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const dbPath = path.join(DATA_DIR, 'instashare.db');
const db = new DatabaseSync(dbPath);

// Initialize tables and FTS5 search index
db.exec(`
  CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL, -- 'file', 'image', 'audio', 'text'
    content TEXT,        -- Text content or notes
    filename TEXT,       -- Stored file name on disk
    original_name TEXT,  -- Display name
    mime_type TEXT,
    size INTEGER DEFAULT 0,
    sender_device TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_items_created_at ON items(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_items_type ON items(type);

  -- Virtual Full Text Search table
  CREATE VIRTUAL TABLE IF NOT EXISTS items_fts USING fts5(
    id UNINDEXED,
    content,
    original_name,
    type,
    tokenize='unicode61'
  );

  -- Triggers to keep FTS index synchronized
  CREATE TRIGGER IF NOT EXISTS items_ai AFTER INSERT ON items BEGIN
    INSERT INTO items_fts(id, content, original_name, type)
    VALUES (new.id, new.content, new.original_name, new.type);
  END;

  CREATE TRIGGER IF NOT EXISTS items_ad AFTER DELETE ON items BEGIN
    DELETE FROM items_fts WHERE id = old.id;
  END;

  CREATE TRIGGER IF NOT EXISTS items_au AFTER UPDATE ON items BEGIN
    DELETE FROM items_fts WHERE id = old.id;
    INSERT INTO items_fts(id, content, original_name, type)
    VALUES (new.id, new.content, new.original_name, new.type);
  END;
`);

export const dbService = {
  addItem(item) {
    const stmt = db.prepare(`
      INSERT INTO items (id, type, content, filename, original_name, mime_type, size, sender_device, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      item.id,
      item.type,
      item.content || null,
      item.filename || null,
      item.original_name || null,
      item.mime_type || null,
      item.size || 0,
      item.sender_device || 'Unknown Device',
      item.created_at || Date.now()
    );
    return this.getItemById(item.id);
  },

  getItemById(id) {
    const stmt = db.prepare(`SELECT * FROM items WHERE id = ?`);
    return stmt.get(id);
  },

  getItems({ search = '', type = 'all', limit = 50, before = null, offset = 0 } = {}) {
    limit = Math.min(Math.max(Number(limit) || 50, 1), 200);
    let baseQuery = '';
    const params = [];

    if (search && search.trim()) {
      // Clean tokens and format for FTS5 prefix matching
      const tokens = search
        .replace(/[^\w\s\u00C0-\u017F]/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);

      if (tokens.length > 0) {
        const ftsQuery = tokens.map((t) => `"${t}"*`).join(' ');
        baseQuery = `
          SELECT i.* FROM items i
          JOIN items_fts f ON i.id = f.id
          WHERE items_fts MATCH ?
        `;
        params.push(ftsQuery);

        if (before) {
          baseQuery += ` AND i.created_at < ?`;
          params.push(Number(before));
        }

        if (type && type !== 'all') {
          baseQuery += ` AND i.type = ?`;
          params.push(type);
        }
      } else {
        baseQuery = `SELECT * FROM items WHERE 1=1`;
        if (before) {
          baseQuery += ` AND created_at < ?`;
          params.push(Number(before));
        }
        if (type && type !== 'all') {
          baseQuery += ` AND type = ?`;
          params.push(type);
        }
      }
    } else {
      baseQuery = `SELECT * FROM items WHERE 1=1`;
      if (before) {
        baseQuery += ` AND created_at < ?`;
        params.push(Number(before));
      }
      if (type && type !== 'all') {
        baseQuery += ` AND type = ?`;
        params.push(type);
      }
    }

    // Fetch limit + 1 to check if there are more older items
    baseQuery += ` ORDER BY created_at DESC LIMIT ?`;
    params.push(limit + 1);

    if (!before && offset > 0) {
      baseQuery += ` OFFSET ?`;
      params.push(Number(offset));
    }

    const stmt = db.prepare(baseQuery);
    const rows = stmt.all(...params);

    const hasMore = rows.length > limit;
    const pagedRows = hasMore ? rows.slice(0, limit) : rows;

    // Return chronological order (oldest top, latest at bottom like WhatsApp/chat)
    pagedRows.reverse();

    return {
      items: pagedRows,
      hasMore,
      oldestTimestamp: pagedRows.length > 0 ? pagedRows[0].created_at : null
    };
  },

  deleteItem(id) {
    const item = this.getItemById(id);
    if (!item) return null;
    const stmt = db.prepare(`DELETE FROM items WHERE id = ?`);
    stmt.run(id);
    return item;
  },

  clearAll() {
    db.exec(`DELETE FROM items;`);
  }
};
