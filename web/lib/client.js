'use client';
export const api = {
  get: (params) => fetch('/api/gas?' + new URLSearchParams(params)).then(r => r.json()),
  post: (body) => fetch('/api/gas', { method: 'POST', body: JSON.stringify(body) }).then(r => r.json()),
};
export function getEmail() { try { return localStorage.getItem('pt_email') || ''; } catch { return ''; } }
export function setEmail(e) { try { localStorage.setItem('pt_email', e); } catch {} }
export function clearEmail() { try { localStorage.removeItem('pt_email'); } catch {} }
