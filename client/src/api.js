// Deteksi mode: saat build untuk GitHub Pages, VITE_STATIC=true
// Maka langsung gunakan api-static.js (localStorage, tanpa backend)
// Saat dev lokal, gunakan fetch ke backend Express /api

import { api as staticApi } from './api-static.js';

const USE_STATIC = import.meta.env.VITE_STATIC === 'true' ||
                   (typeof window !== 'undefined' && window.location.protocol === 'file:');

// Original: fetch ke backend Express
async function req(path, opts = {}) {
  const res = await fetch('/api' + path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan pada server');
  return data;
}

const fetchApi = {
  get: (p) => req(p),
  post: (p, body) => req(p, { method: 'POST', body: JSON.stringify(body) }),
  put: (p, body) => req(p, { method: 'PUT', body: JSON.stringify(body) }),
  del: (p) => req(p, { method: 'DELETE' }),
};

export const api = USE_STATIC ? staticApi : fetchApi;
