import { createClient } from '@supabase/supabase-js';
import { sha256 as jsSha256 } from 'js-sha256';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Mock database storage
const mockDb = {
  gifts: JSON.parse(localStorage.getItem('bloom_gifts') || '{}'),
  photos: JSON.parse(localStorage.getItem('bloom_photos') || '[]'),
};

const saveMockDb = () => {
  localStorage.setItem('bloom_gifts', JSON.stringify(mockDb.gifts));
  localStorage.setItem('bloom_photos', JSON.stringify(mockDb.photos));
};

// Mock Storage Map for in-memory caching
const mockStorage = new Map();

// IndexedDB configuration to persist Blob files across reloads/tabs
const DB_NAME = 'bloom_mock_storage_db';
const STORE_NAME = 'photos_blobs';

function openIndexedDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

async function saveBlobToIndexedDb(key, fileBlob) {
  try {
    const db = await openIndexedDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME); // Corrected typo here (from tx.transaction.objectStore)
      const request = store.put(fileBlob, key);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error('IndexedDB write error:', err);
  }
}

async function getBlobFromIndexedDb(key) {
  try {
    const db = await openIndexedDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME); // Corrected typo here (from tx.transaction.objectStore)
      const request = store.get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error('IndexedDB read error:', err);
    return null;
  }
}

class MockQueryBuilder {
  constructor(table) {
    this.table = table;
    this.filters = [];
    this.orderConfig = null;
  }
  
  select() {
    return this;
  }

  eq(column, value) {
    this.filters.push({ column, value });
    return this;
  }

  order(column, { ascending = true } = {}) {
    this.orderConfig = { column, ascending };
    return this;
  }

  async execute() {
    // Sync with the host server mock database JSON file
    try {
      const response = await fetch('/api/mock-db');
      if (response.ok) {
        const serverDb = await response.json();
        mockDb.gifts = serverDb.gifts || {};
        mockDb.photos = serverDb.photos || [];
      }
    } catch (e) {
      console.warn("Could not sync with local server DB, using local storage fallback:", e);
    }

    let list = [];
    if (this.table === 'gifts') {
      list = Object.values(mockDb.gifts);
    } else if (this.table === 'photos') {
      list = [...mockDb.photos];
    }

    // Apply filters
    for (const filter of this.filters) {
      list = list.filter(item => item[filter.column] === filter.value);
    }

    // Apply sorting
    if (this.orderConfig) {
      const { column, ascending } = this.orderConfig;
      list.sort((a, b) => {
        if (a[column] < b[column]) return ascending ? -1 : 1;
        if (a[column] > b[column]) return ascending ? 1 : -1;
        return 0;
      });
    }

    return { data: list, error: null };
  }

  async single() {
    const res = await this.execute();
    return { data: res.data[0] || null, error: res.data[0] ? null : { message: 'Row not found' } };
  }

  then(onfulfilled, onrejected) {
    return this.execute().then(onfulfilled, onrejected);
  }
}

// Fallback ID generator (completely non-secure alternative, no browser crypto API)
export function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// Fallback Salt generator
export function generateSalt() {
  return Math.random().toString(36).substring(2) + 
         Math.random().toString(36).substring(2);
}

class MockTable {
  constructor(table) {
    this.table = table;
  }

  select() {
    return new MockQueryBuilder(this.table);
  }

  insert(rows) {
    const promise = (async () => {
      const data = Array.isArray(rows) ? rows : [rows];
      const inserted = [];

      for (const row of data) {
        const id = row.id || generateUUID();
        const newRow = { 
          ...row, 
          id, 
          created_at: new Date().toISOString() 
        };

        if (this.table === 'gifts') {
          mockDb.gifts[id] = newRow;
          try {
            await fetch('/api/mock-db', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ type: 'gift', data: newRow })
            });
          } catch (e) {
            console.warn("Failed to POST gift to server DB:", e);
          }
        } else if (this.table === 'photos') {
          mockDb.photos.push(newRow);
          try {
            await fetch('/api/mock-db', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ type: 'photo', data: newRow })
            });
          } catch (e) {
            console.warn("Failed to POST photo to server DB:", e);
          }
        }

        inserted.push(newRow);
      }

      saveMockDb();

      return { 
        data: Array.isArray(rows) ? inserted : inserted[0], 
        error: null 
      };
    })();

    promise.select = () => promise;
    return promise;
  }

  async update(values) {
    return {
      eq: async (column, value) => {
        if (this.table === 'gifts') {
          const match = Object.values(mockDb.gifts).find(item => item[column] === value);
          if (match) {
            Object.assign(match, values);
            saveMockDb();
            try {
              await fetch('/api/mock-db', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type: 'gift', data: match })
              });
            } catch (e) {
              console.warn("Failed to POST update to server DB:", e);
            }
          }
        }
        return { error: null };
      }
    };
  }
}

const mockStorageClient = {
  from: (bucket) => ({
    upload: async (path, file) => {
      const key = `${bucket}/${path}`;
      const objectUrl = URL.createObjectURL(file);
      mockStorage.set(key, objectUrl);
      
      // Save file Blob in IndexedDB so it survives browser reloads/redirects
      await saveBlobToIndexedDb(key, file);
      
      // Also upload to host server disk so it is accessible by other devices on local network
      try {
        const cleanPath = path.replace(/\//g, '_');
        await fetch('/api/mock-upload', {
          method: 'POST',
          headers: {
            'x-filename': cleanPath
          },
          body: file
        });
      } catch (e) {
        console.warn("Failed to upload photo to server disk:", e);
      }
      
      return { data: { path }, error: null };
    },
    createSignedUrl: async (path, expiresIn) => {
      const cleanPath = path.replace(/\//g, '_');
      const origin = window.location.origin;
      const serverUrl = `${origin}/uploads/${cleanPath}`;

      // Check if file exists on server by doing a quick HEAD request
      try {
        const check = await fetch(serverUrl, { method: 'HEAD' });
        if (check.ok) {
          return { data: { signedUrl: serverUrl }, error: null };
        }
      } catch (e) {
        // Fallback to local
      }

      const key = `${bucket}/${path}`;
      const blob = await getBlobFromIndexedDb(key);
      if (blob) {
        const objectUrl = URL.createObjectURL(blob);
        return { data: { signedUrl: objectUrl }, error: null };
      }
      
      const storedUrl = mockStorage.get(key);
      return { 
        data: { 
          signedUrl: storedUrl || path 
        }, 
        error: null 
      };
    },
    getPublicUrl: (path) => {
      const cleanPath = path.replace(/\//g, '_');
      const origin = window.location.origin;
      return { 
        data: { 
          publicUrl: `${origin}/uploads/${cleanPath}` 
        } 
      };
    }
  })
};

const mockSupabase = {
  from: (table) => new MockTable(table),
  storage: mockStorageClient,
  isMock: true
};

export const supabase = (supabaseUrl && supabaseAnonKey) 
  ? createClient(supabaseUrl, supabaseAnonKey) 
  : mockSupabase;

// Export custom SHA-256 function for PIN security using js-sha256 library
export async function sha256(message) {
  return jsSha256(message);
}
