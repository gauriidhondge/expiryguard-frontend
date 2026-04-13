const API_BASE = '/api';

// ── helpers ──────────────────────────────────────────────
function getToken() {
  try { return JSON.parse(localStorage.getItem('eg_user'))?.token || ''; }
  catch { return ''; }
}

function authHeaders() {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${getToken()}`,
  };
}

async function handleRes(res) {
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Request failed (${res.status})`);
  }
  return res.json();
}

// ── AUTH ─────────────────────────────────────────────────
export const registerUser = (data) =>
  fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  }).then(handleRes);

export const loginUser = (data) =>
  fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  }).then(handleRes);

// ── ITEMS ─────────────────────────────────────────────────
export const fetchItems = () =>
  fetch(`${API_BASE}/items`, { headers: authHeaders() }).then(handleRes);

export const createItem = (data) =>
  fetch(`${API_BASE}/items`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data),
  }).then(handleRes);

export const updateItem = (id, data) =>
  fetch(`${API_BASE}/items/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(data),
  }).then(handleRes);

export const deleteItem = (id) =>
  fetch(`${API_BASE}/items/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  }).then(handleRes);
