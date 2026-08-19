/* ── API Config ──────────────────────────────────────────────────────────────── */
const API = '/api';

/* ── Auth Store ──────────────────────────────────────────────────────────────── */
const Auth = {
  token:    () => localStorage.getItem('oes_token'),
  user:     () => { try { return JSON.parse(localStorage.getItem('oes_user')); } catch { return null; } },
  set:      (token, user) => { localStorage.setItem('oes_token', token); localStorage.setItem('oes_user', JSON.stringify(user)); },
  clear:    () => { localStorage.removeItem('oes_token'); localStorage.removeItem('oes_user'); },
  loggedIn: () => !!localStorage.getItem('oes_token'),
  role:     () => Auth.user()?.role || null,
  isAdmin:  () => Auth.role() === 'admin',
  isTeacher:() => Auth.role() === 'teacher',
  isStudent:() => Auth.role() === 'student',
};

/* ── HTTP Client ─────────────────────────────────────────────────────────────── */
async function http(method, path, body = null) {
  const headers = { 'Content-Type': 'application/json' };
  const token   = Auth.token();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const cfg = { method, headers };
  if (body) cfg.body = JSON.stringify(body);

  try {
    const res  = await fetch(API + path, cfg);
    const data = await res.json();
    if (res.status === 401) { Auth.clear(); location.href = '/index.html'; return null; }
    return { ok: res.ok, status: res.status, ...data };
  } catch (e) {
    showToast('Network error. Check server connection.', 'error');
    return null;
  }
}
const GET    = p      => http('GET',    p);
const POST   = (p, b) => http('POST',   p, b);
const PUT    = (p, b) => http('PUT',    p, b);
const PATCH  = (p, b) => http('PATCH',  p, b);
const DELETE = p      => http('DELETE', p);

/* ── Toast ───────────────────────────────────────────────────────────────────── */
function showToast(msg, type = 'info', duration = 3500) {
  let root = document.getElementById('toast-root');
  if (!root) { root = document.createElement('div'); root.id = 'toast-root'; document.body.appendChild(root); }
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<span>${icons[type]||''}</span><span>${msg}</span>`;
  root.appendChild(t);
  setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, duration);
}

/* ── DOM helpers ─────────────────────────────────────────────────────────────── */
const $    = (s, ctx = document) => ctx.querySelector(s);
const $$   = (s, ctx = document) => [...ctx.querySelectorAll(s)];
const el   = id => document.getElementById(id);
const html = (id, h) => { const e = el(id); if (e) e.innerHTML = h; };
const hide = (...ids) => ids.forEach(id => { const e = typeof id === 'string' ? el(id) : id; if (e) e.classList.add('hidden'); });
const show = (...ids) => ids.forEach(id => { const e = typeof id === 'string' ? el(id) : id; if (e) e.classList.remove('hidden'); });
const val  = id => { const e = el(id); return e ? e.value.trim() : ''; };
const setVal = (id, v) => { const e = el(id); if (e) e.value = v; };

/* ── Modals ──────────────────────────────────────────────────────────────────── */
function openModal(id)  { const m = el(id); if (m) { m.classList.add('active'); document.body.style.overflow = 'hidden'; } }
function closeModal(id) { const m = el(id); if (m) { m.classList.remove('active'); document.body.style.overflow = ''; } }
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) { e.target.classList.remove('active'); document.body.style.overflow = ''; }
});

/* ── Spinner / Empty ─────────────────────────────────────────────────────────── */
const spin  = id => html(id, `<div class="loading-state"><div class="spinner"></div><p>Loading...</p></div>`);
const empty = (id, icon, title, sub = '') => html(id, `<div class="empty-state"><div class="empty-icon">${icon}</div><h3>${title}</h3><p>${sub}</p></div>`);

/* ── Guard ───────────────────────────────────────────────────────────────────── */
function guard(role) {
  if (!Auth.loggedIn()) { location.href = '/index.html'; return false; }
  if (role && Auth.role() !== role) {
    const map = { admin: '/pages/admin/dashboard.html', teacher: '/pages/teacher/dashboard.html', student: '/pages/student/dashboard.html' };
    location.href = map[Auth.role()] || '/index.html';
    return false;
  }
  return true;
}

/* ── Helpers ─────────────────────────────────────────────────────────────────── */
const initials = name => (name || '').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?';
const fmtDate  = d => new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
const fmtSecs  = s => { const m = Math.floor(s/60).toString().padStart(2,'0'); return `${m}:${(s%60).toString().padStart(2,'0')}`; };
const timeAgo  = d => { const s = Math.floor((Date.now()-new Date(d))/1000); if(s<60) return 'just now'; if(s<3600) return `${Math.floor(s/60)}m ago`; if(s<86400) return `${Math.floor(s/3600)}h ago`; return new Date(d).toLocaleDateString(); };
const statusBadge = s => { const m = { draft:'badge-draft',published:'badge-published',active:'badge-active',closed:'badge-closed' }; return `<span class="badge ${m[s]||'badge-gray'}">${s}</span>`; };
const roleBadge   = r => `<span class="badge badge-${r}">${r}</span>`;
const passBadge   = p => `<span class="badge badge-${p?'success':'danger'}">${p?'Pass':'Fail'}</span>`;

function logout() {
  if (confirm('Log out?')) { Auth.clear(); location.href = '/index.html'; }
}
function debounce(fn, ms = 300) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

/* ── Page nav helper (single-page dashboard) ─────────────────────────────────── */
function buildSPA(pages, navItems) {
  const showPage = name => {
    pages.forEach(p => { const e = el(`page-${p}`); if (e) e.classList.toggle('hidden', p !== name); });
    $$('.nav-item').forEach((n, i) => n.classList.remove('active'));
    const idx = navItems.indexOf(name);
    if (idx >= 0) $$('.nav-item')[idx].classList.add('active');
  };
  return showPage;
}
