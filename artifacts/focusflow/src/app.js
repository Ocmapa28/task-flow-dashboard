// ── Helpers ───────────────────────────────────────────────────────────────────
const API = '/api';
let currentUser = null;

function getToken() { return localStorage.getItem('ff_token') || ''; }
function setToken(t) { if (t) localStorage.setItem('ff_token', t); }
function clearToken() { localStorage.removeItem('ff_token'); }

async function api(method, path, body) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` },
    credentials: 'include',
  };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(`${API}${path}`, opts);
  if (res.status === 401) { showLanding(); throw new Error('Unauthorized'); }
  if (!res.ok) { const t = await res.text(); throw new Error(t); }
  return res.json();
}

function fmtRupee(n) {
  return (n < 0 ? '-₹' : '₹') + Math.abs(n).toFixed(2);
}

function timeAgo(iso) {
  const d = new Date(iso + (iso.endsWith('Z') ? '' : 'Z'));
  const s = Math.floor((Date.now() - d) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return d.toLocaleDateString();
}

function formatDate(iso) {
  const d = new Date(iso + (iso.endsWith('Z') ? '' : 'Z'));
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function escHtml(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function isOverdue(dueDate) {
  if (!dueDate) return false;
  return new Date(dueDate) < new Date(new Date().toDateString());
}

// ── PWA Service Worker ─────────────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

// ── Dark Mode ─────────────────────────────────────────────────────────────────
const html = document.documentElement;
let isDark = localStorage.getItem('ff_dark') === '1';

function applyDark(on) {
  html.classList.toggle('dark', on);
  document.getElementById('icon-sun').classList.toggle('hidden', !on);
  document.getElementById('icon-moon').classList.toggle('hidden', on);
}
applyDark(isDark);

document.getElementById('dark-toggle').addEventListener('click', () => {
  isDark = !isDark;
  localStorage.setItem('ff_dark', isDark ? '1' : '0');
  applyDark(isDark);
  rechartAll();
});

function chartText() { return isDark ? '#94a3b8' : '#6b7280'; }
function chartGrid() { return isDark ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)'; }
function rechartAll() {
  if (activeTab === 'expenses') loadExpenses();
  if (activeTab === 'analytics') loadAnalytics();
}

// ── Date header ───────────────────────────────────────────────────────────────
const nowDate = new Date();
const headerDateEl = document.getElementById('header-date');
if (headerDateEl) headerDateEl.textContent = nowDate.toLocaleDateString([], { weekday:'long', month:'long', day:'numeric' });

// ── Landing Page ──────────────────────────────────────────────────────────────
const landingPage = document.getElementById('landing-page');
const authWrapper = document.getElementById('auth-wrapper');
const appWrapper = document.getElementById('app-wrapper');
const loginPage = document.getElementById('login-page');
const signupPage = document.getElementById('signup-page');

function showLanding() {
  landingPage.classList.add('show');
  authWrapper.style.display = 'none';
  appWrapper.style.display = 'none';
  currentUser = null;
}

function showAuth(page = 'login') {
  landingPage.classList.remove('show');
  authWrapper.style.display = 'flex';
  appWrapper.style.display = 'none';
  currentUser = null;
  if (page === 'signup') {
    loginPage.classList.add('hidden');
    signupPage.classList.remove('hidden');
  } else {
    signupPage.classList.add('hidden');
    loginPage.classList.remove('hidden');
  }
}

function showApp(user) {
  currentUser = user;
  landingPage.classList.remove('show');
  authWrapper.style.display = 'none';
  appWrapper.style.display = 'flex';
  appWrapper.classList.remove('hidden');
  const initials = (user.name || 'U').split(' ').map(p => p[0]).join('').toUpperCase().slice(0,2);
  document.getElementById('header-user-initials').textContent = initials;
  document.getElementById('profile-avatar-big').textContent = initials;
}

// Landing page buttons
document.getElementById('landing-login-btn').addEventListener('click', () => showAuth('login'));
document.getElementById('landing-signup-btn').addEventListener('click', () => showAuth('signup'));
document.getElementById('landing-start-btn').addEventListener('click', () => showAuth('signup'));
document.getElementById('landing-signin-btn').addEventListener('click', () => showAuth('login'));

document.getElementById('go-signup').addEventListener('click', () => {
  loginPage.classList.add('hidden'); signupPage.classList.remove('hidden');
});
document.getElementById('go-login').addEventListener('click', () => {
  signupPage.classList.add('hidden'); loginPage.classList.remove('hidden');
});

function setAuthError(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.classList.toggle('hidden', !msg);
}

document.getElementById('login-btn').addEventListener('click', async () => {
  setAuthError('login-error', '');
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  if (!email || !password) { setAuthError('login-error', 'Please fill in all fields.'); return; }
  try {
    const { user, token } = await fetch(`${API}/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ email, password })
    }).then(async r => { if (!r.ok) throw new Error((await r.json()).error); return r.json(); });
    setToken(token);
    showApp(user);
    initApp().catch(() => {});
  } catch (e) { setAuthError('login-error', e.message); }
});

document.getElementById('login-password').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('login-btn').click();
});

document.getElementById('signup-btn').addEventListener('click', async () => {
  setAuthError('signup-error', '');
  const name = document.getElementById('signup-name').value.trim();
  const email = document.getElementById('signup-email').value.trim();
  const password = document.getElementById('signup-password').value;
  if (!name || !email || !password) { setAuthError('signup-error', 'Please fill in all fields.'); return; }
  try {
    const { user, token } = await fetch(`${API}/auth/signup`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ name, email, password })
    }).then(async r => { if (!r.ok) throw new Error((await r.json()).error); return r.json(); });
    setToken(token);
    showApp(user);
    initApp().catch(() => {});
  } catch (e) { setAuthError('signup-error', e.message); }
});

document.getElementById('signup-password').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('signup-btn').click();
});

document.getElementById('logout-btn').addEventListener('click', async () => {
  await fetch(`${API}/auth/logout`, {
    method: 'POST', credentials: 'include',
    headers: { 'Authorization': `Bearer ${getToken()}` },
  }).catch(() => {});
  clearToken();
  localStorage.removeItem('ff_chat_history');
  localStorage.removeItem('ff_briefing_date');
  showLanding();
});

document.getElementById('header-user-btn').addEventListener('click', () => switchTab('profile'));

// Check existing session
async function checkSession() {
  try {
    const token = getToken();
    if (!token) throw new Error('No token');
    const { user } = await fetch(`${API}/auth/me`, {
      credentials: 'include',
      headers: { 'Authorization': `Bearer ${token}` },
    }).then(async r => {
      if (!r.ok) throw new Error('Not logged in');
      return r.json();
    });
    showApp(user);
    initApp().catch(() => {});
  } catch {
    showLanding();
  }
}

// ── Sidebar / Navigation ──────────────────────────────────────────────────────
const navItems = document.querySelectorAll('.nav-item[data-tab]');
const sections = document.querySelectorAll('.section');
let activeTab = 'dashboard';
const pageTitles = {
  dashboard:'Dashboard', tasks:'Task Manager', timer:'Pomodoro Timer',
  expenses:'Expenses', weekly:'Weekly Planner', goals:'Goal Tracker',
  analytics:'Analytics', habits:'Habit Tracker', kanban:'Business Kanban',
  ideas:'Idea Vault', journal:'Daily Journal', profile:'Profile',
};

function switchTab(tab) {
  activeTab = tab;
  navItems.forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  sections.forEach(s => s.classList.remove('active'));
  const sec = document.getElementById(`tab-${tab}`);
  if (sec) sec.classList.add('active');
  document.getElementById('page-title').textContent = pageTitles[tab] || tab;
  if (sidebar.classList.contains('open')) closeSidebar();
  if (tab === 'expenses') loadExpenses();
  if (tab === 'weekly') loadWeekly();
  if (tab === 'goals') loadGoals();
  if (tab === 'analytics') loadAnalytics();
  if (tab === 'habits') loadHabits();
  if (tab === 'kanban') loadKanban();
  if (tab === 'profile') loadProfile();
  if (tab === 'dashboard') loadDashboard();
  if (tab === 'journal') loadJournal();
}

navItems.forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// ── Sidebar behaviour ─────────────────────────────────────────────────────────
const sidebar = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebar-overlay');

function openSidebar() { sidebar.classList.add('open'); sidebarOverlay.classList.add('visible'); }
function closeSidebar() { sidebar.classList.remove('open'); sidebarOverlay.classList.remove('visible'); }

document.getElementById('hamburger').addEventListener('click', () => {
  if (sidebar.classList.contains('open')) closeSidebar();
  else if (document.body.classList.contains('sidebar-collapsed')) {
    document.body.classList.remove('sidebar-collapsed');
    localStorage.setItem('ff_sidebar_collapsed','0');
  } else {
    if (window.innerWidth < 768) openSidebar();
    else { document.body.classList.add('sidebar-collapsed'); localStorage.setItem('ff_sidebar_collapsed','1'); }
  }
});

document.getElementById('sidebar-close-btn').addEventListener('click', () => {
  if (sidebar.classList.contains('open')) closeSidebar();
  else { document.body.classList.add('sidebar-collapsed'); localStorage.setItem('ff_sidebar_collapsed','1'); }
});

sidebarOverlay.addEventListener('click', closeSidebar);
if (localStorage.getItem('ff_sidebar_collapsed') === '1') document.body.classList.add('sidebar-collapsed');

// ── Notifications ─────────────────────────────────────────────────────────────
async function loadNotifications() {
  try {
    const notes = await api('GET', '/dashboard/notifications');
    const area = document.getElementById('notification-area');
    area.innerHTML = notes.map(n => {
      const color = n.type==='error'?'bg-red-50 border-red-200 text-red-700':n.type==='warning'?'bg-amber-50 border-amber-200 text-amber-700':n.type==='success'?'bg-emerald-50 border-emerald-200 text-emerald-700':'bg-blue-50 border-blue-200 text-blue-700';
      return `<div class="notification ${color}">${escHtml(n.message)}</div>`;
    }).join('');
  } catch {}
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
async function loadDashboard() {
  try {
    const [summary, tasks, habits] = await Promise.all([
      api('GET', '/dashboard/summary'),
      api('GET', '/tasks'),
      api('GET', '/habits'),
    ]);
    document.getElementById('dash-task-completed').textContent = summary.todayTaskCompleted;
    document.getElementById('dash-task-total').textContent = summary.todayTaskTotal;
    const pct = summary.todayTaskTotal > 0 ? Math.round(summary.todayTaskCompleted / summary.todayTaskTotal * 100) : 0;
    document.getElementById('dash-task-bar').style.width = pct + '%';
    document.getElementById('dash-balance').textContent = fmtRupee(summary.balance);
    document.getElementById('dash-balance').className = `text-3xl font-extrabold mb-1 ${summary.balance >= 0 ? 'text-emerald-600' : 'text-red-500'}`;
    document.getElementById('dash-sessions').textContent = getSessionCount();
    const goalsData = await api('GET', '/goals');
    document.getElementById('dash-goals').textContent = goalsData.filter(g => g.current < g.target).length;

    const recentEl = document.getElementById('dash-recent-tasks');
    const recent = tasks.filter(t => !t.completed).slice(0, 5);
    recentEl.innerHTML = recent.length ? recent.map(t => `
      <div class="flex items-center gap-2 py-1.5 border-b border-gray-50 last:border-0">
        <div class="w-2 h-2 rounded-full flex-shrink-0 ${t.priority==='High'?'bg-red-400':t.priority==='Low'?'bg-green-400':'bg-amber-400'}"></div>
        <span class="text-sm text-gray-700 flex-1 truncate ${isOverdue(t.due_date)?'text-red-500':''}">${escHtml(t.text)}</span>
        <span class="text-xs px-1.5 py-0.5 rounded-md ${t.tag==='Study'?'bg-indigo-50 text-indigo-600':t.tag==='Business'?'bg-amber-50 text-amber-700':'bg-emerald-50 text-emerald-700'}">${t.tag}</span>
      </div>`).join('') : '<p class="text-sm text-gray-400 py-2">All caught up! ✨</p>';

    const habitsEl = document.getElementById('dash-habits');
    habitsEl.innerHTML = habits.length ? habits.slice(0,6).map(h => `
      <div class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium ${h.todayDone ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}">
        ${h.todayDone ? '✅' : '⭕'} ${escHtml(h.name)}
      </div>`).join('') : '<p class="text-sm text-gray-400">No habits yet</p>';

    loadNotifications();
  } catch (e) { console.error(e); }
}

// ── Tasks ─────────────────────────────────────────────────────────────────────
let taskFilter = 'all';
let allTasks = [];

async function loadTasks() {
  try {
    allTasks = await api('GET', '/tasks');
    renderTasks();
  } catch {}
}

function renderTasks() {
  const list = document.getElementById('task-list');
  const empty = document.getElementById('task-empty');
  let tasks = [...allTasks];
  if (taskFilter === 'Study' || taskFilter === 'Business' || taskFilter === 'Personal') tasks = tasks.filter(t => t.tag === taskFilter);
  if (taskFilter === 'High') tasks = tasks.filter(t => t.priority === 'High');
  if (taskFilter === 'pending') tasks = tasks.filter(t => !t.completed);
  if (taskFilter === 'done') tasks = tasks.filter(t => t.completed);
  if (taskFilter === 'overdue') tasks = tasks.filter(t => !t.completed && isOverdue(t.due_date));
  if (tasks.length === 0) { list.innerHTML = ''; empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');
  list.innerHTML = tasks.map(t => `
    <div class="card !p-3.5 flex items-start gap-3 slide-in task-item ${isOverdue(t.due_date) && !t.completed ? 'border-red-200' : ''}" data-id="${t.id}">
      <button class="task-toggle w-5 h-5 rounded-full border-2 flex-shrink-0 mt-0.5 flex items-center justify-center transition
        ${t.completed ? 'bg-indigo-500 border-indigo-500 text-white' : 'border-gray-300 hover:border-indigo-400'}"
        data-id="${t.id}" data-done="${t.completed}">
        ${t.completed ? '<svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"/></svg>' : ''}
      </button>
      <div class="flex-1 min-w-0">
        <p class="text-sm font-medium leading-snug ${t.completed ? 'line-through text-gray-400' : 'text-gray-800'}">${escHtml(t.text)}</p>
        <div class="flex gap-2 mt-1.5 flex-wrap items-center">
          <span class="text-xs px-2 py-0.5 rounded-full font-medium ${t.tag==='Study'?'bg-indigo-50 text-indigo-600':t.tag==='Business'?'bg-amber-50 text-amber-700':'bg-emerald-50 text-emerald-700'}">${t.tag}</span>
          <span class="text-xs px-2 py-0.5 rounded-full font-medium ${t.priority==='High'?'bg-red-50 text-red-600':t.priority==='Low'?'bg-green-50 text-green-600':'bg-yellow-50 text-yellow-600'}">${t.priority}</span>
          ${t.due_date ? `<span class="text-xs ${isOverdue(t.due_date) && !t.completed ? 'text-red-500 font-semibold' : 'text-gray-400'}">📅 ${t.due_date}</span>` : ''}
        </div>
      </div>
      <div class="flex items-center gap-1 flex-shrink-0">
        <select class="task-day text-xs border border-gray-200 rounded-lg px-1.5 py-1 bg-white text-gray-500" data-id="${t.id}">
          <option value="">Day</option>
          ${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => `<option value="${d}" ${t.week_day===d?'selected':''}>${d}</option>`).join('')}
        </select>
        <button class="task-del text-gray-300 hover:text-red-400 transition p-1" data-id="${t.id}">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
        </button>
      </div>
    </div>`).join('');
}

document.getElementById('task-add-btn').addEventListener('click', async () => {
  const text = document.getElementById('task-input').value.trim();
  const tag = document.getElementById('task-tag').value;
  const priority = document.getElementById('task-priority').value;
  const due_date = document.getElementById('task-due').value;
  if (!text) { document.getElementById('task-input').focus(); return; }
  await api('POST', '/tasks', { text, tag, priority, due_date: due_date || undefined });
  document.getElementById('task-input').value = '';
  document.getElementById('task-due').value = '';
  await loadTasks();
  checkBadgesQuiet();
});

document.getElementById('task-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('task-add-btn').click();
});

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    taskFilter = btn.dataset.filter;
    renderTasks();
  });
});

document.getElementById('task-list').addEventListener('click', async e => {
  const toggle = e.target.closest('.task-toggle');
  const del = e.target.closest('.task-del');
  if (toggle) {
    const done = toggle.dataset.done === 'true' || toggle.dataset.done === '1';
    await api('PATCH', `/tasks/${toggle.dataset.id}`, { completed: !done });
    await loadTasks();
    checkBadgesQuiet();
  } else if (del) {
    await api('DELETE', `/tasks/${del.dataset.id}`);
    await loadTasks();
  }
});

document.getElementById('task-list').addEventListener('change', async e => {
  const sel = e.target.closest('.task-day');
  if (sel) {
    await api('PATCH', `/tasks/${sel.dataset.id}`, { week_day: sel.value || null });
    await loadWeekly();
  }
});

// ── Pomodoro Timer ─────────────────────────────────────────────────────────────
let timerInterval = null;
let timerSeconds = 25 * 60;
let timerRunning = false;
let isFocusMode = true;
const CIRCUMFERENCE = 2 * Math.PI * 45;
const FOCUS_DURATION = 25 * 60;
const BREAK_DURATION = 5 * 60;
const SESSION_KEY = `ff_sessions_${new Date().toDateString()}`;

function getSessionCount() {
  return parseInt(localStorage.getItem(SESSION_KEY) || '0', 10);
}

function updateTimerDisplay() {
  const m = Math.floor(timerSeconds / 60).toString().padStart(2, '0');
  const s = (timerSeconds % 60).toString().padStart(2, '0');
  document.getElementById('timer-display').textContent = `${m}:${s}`;
  const total = isFocusMode ? FOCUS_DURATION : BREAK_DURATION;
  const offset = CIRCUMFERENCE * (1 - timerSeconds / total);
  document.getElementById('timer-circle').style.strokeDasharray = CIRCUMFERENCE;
  document.getElementById('timer-circle').style.strokeDashoffset = offset;
  document.getElementById('session-count').textContent = getSessionCount();
}

document.getElementById('mode-focus').addEventListener('click', () => {
  isFocusMode = true; clearInterval(timerInterval); timerRunning = false;
  timerSeconds = FOCUS_DURATION;
  document.getElementById('timer-start').textContent = 'Start';
  document.getElementById('mode-focus').classList.add('bg-indigo-500','text-white');
  document.getElementById('mode-break').classList.remove('bg-indigo-500','text-white');
  document.getElementById('timer-mode-label').textContent = 'Focus';
  updateTimerDisplay();
});

document.getElementById('mode-break').addEventListener('click', () => {
  isFocusMode = false; clearInterval(timerInterval); timerRunning = false;
  timerSeconds = BREAK_DURATION;
  document.getElementById('timer-start').textContent = 'Start';
  document.getElementById('mode-break').classList.add('bg-indigo-500','text-white');
  document.getElementById('mode-focus').classList.remove('bg-indigo-500','text-white');
  document.getElementById('timer-mode-label').textContent = 'Break';
  updateTimerDisplay();
});

document.getElementById('timer-start').addEventListener('click', () => {
  if (timerRunning) {
    clearInterval(timerInterval); timerRunning = false;
    document.getElementById('timer-start').textContent = 'Resume';
  } else {
    timerRunning = true;
    document.getElementById('timer-start').textContent = 'Pause';
    timerInterval = setInterval(() => {
      timerSeconds--;
      if (timerSeconds <= 0) {
        clearInterval(timerInterval); timerRunning = false;
        document.getElementById('timer-start').textContent = 'Start';
        if (isFocusMode) {
          const count = getSessionCount() + 1;
          localStorage.setItem(SESSION_KEY, count);
          document.getElementById('session-count').textContent = count;
          checkBadgesQuiet();
        }
        timerSeconds = isFocusMode ? FOCUS_DURATION : BREAK_DURATION;
      }
      updateTimerDisplay();
    }, 1000);
  }
});

document.getElementById('timer-reset').addEventListener('click', () => {
  clearInterval(timerInterval); timerRunning = false;
  timerSeconds = isFocusMode ? FOCUS_DURATION : BREAK_DURATION;
  document.getElementById('timer-start').textContent = 'Start';
  updateTimerDisplay();
});

updateTimerDisplay();

// ── Expenses ──────────────────────────────────────────────────────────────────
let expenseChart = null;

async function loadExpenses() {
  try {
    const [expenses, chartData] = await Promise.all([
      api('GET', '/expenses'),
      api('GET', '/analytics/expenses-30days'),
    ]);
    const income = expenses.filter(e => e.type === 'income').reduce((s, e) => s + e.amount, 0);
    const expense = expenses.filter(e => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
    document.getElementById('exp-balance').textContent = fmtRupee(income - expense);
    document.getElementById('exp-income').textContent = fmtRupee(income);
    document.getElementById('exp-expense').textContent = fmtRupee(expense);

    const list = document.getElementById('expense-list');
    const empty = document.getElementById('expense-empty');
    if (expenses.length === 0) { list.innerHTML = ''; empty.classList.remove('hidden'); }
    else {
      empty.classList.add('hidden');
      list.innerHTML = expenses.slice(0, 30).map(e => `
        <div class="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0 expense-item">
          <span class="text-lg">${e.type === 'income' ? '💚' : '🔴'}</span>
          <span class="flex-1 text-sm text-gray-700 truncate">${escHtml(e.label)}</span>
          <span class="text-sm font-semibold ${e.type === 'income' ? 'text-emerald-600' : 'text-red-500'}">${e.type === 'income' ? '+' : '-'}${fmtRupee(e.amount)}</span>
          <span class="text-xs text-gray-400">${timeAgo(e.created_at)}</span>
          <button class="exp-del text-gray-300 hover:text-red-400 transition" data-id="${e.id}">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>`).join('');
    }

    if (expenseChart) { expenseChart.destroy(); expenseChart = null; }
    const labels = chartData.map(r => r.day.slice(5));
    const ctx = document.getElementById('expense-chart').getContext('2d');
    expenseChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'Income', data: chartData.map(r => r.income), backgroundColor: 'rgba(16,185,129,.7)', borderRadius: 4 },
          { label: 'Expense', data: chartData.map(r => r.expense), backgroundColor: 'rgba(239,68,68,.7)', borderRadius: 4 },
        ],
      },
      options: { responsive: true, plugins: { legend: { labels: { color: chartText() } } }, scales: { x: { ticks: { color: chartText() }, grid: { color: chartGrid() } }, y: { ticks: { color: chartText() }, grid: { color: chartGrid() } } } },
    });

    checkBadgesQuiet();
  } catch (e) { console.error(e); }
}

document.getElementById('exp-add-btn').addEventListener('click', async () => {
  const label = document.getElementById('exp-label').value.trim();
  const amount = parseFloat(document.getElementById('exp-amount').value);
  const type = document.getElementById('exp-type').value;
  if (!label || !amount || amount <= 0) return;
  await api('POST', '/expenses', { label, amount, type });
  document.getElementById('exp-label').value = '';
  document.getElementById('exp-amount').value = '';
  await loadExpenses();
});

document.getElementById('exp-amount').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('exp-add-btn').click();
});

document.getElementById('expense-list').addEventListener('click', async e => {
  const btn = e.target.closest('.exp-del');
  if (!btn) return;
  await api('DELETE', `/expenses/${btn.dataset.id}`);
  await loadExpenses();
});

// ── Weekly Planner ─────────────────────────────────────────────────────────────
async function loadWeekly() {
  try {
    const tasks = await api('GET', '/tasks');
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const grid = document.getElementById('weekly-grid');
    const todayShort = new Date().toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3);
    grid.innerHTML = days.map(day => {
      const dayTasks = tasks.filter(t => t.week_day === day);
      const isToday = day === todayShort;
      return `
        <div class="card ${isToday ? 'ring-2 ring-indigo-400' : ''}">
          <div class="flex items-center gap-2 mb-3">
            <h3 class="font-bold text-sm text-gray-800 flex-1">${day}</h3>
            ${isToday ? '<span class="text-xs bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded-full font-semibold">Today</span>' : ''}
            <span class="text-xs text-gray-400">${dayTasks.length}</span>
          </div>
          <div class="space-y-1.5 min-h-12">
            ${dayTasks.map(t => `
              <div class="flex items-center gap-1.5 py-1 px-2 rounded-lg text-xs ${t.completed ? 'bg-emerald-50 text-emerald-600' : 'bg-gray-50 text-gray-700'}">
                <span>${t.completed ? '✅' : '⭕'}</span>
                <span class="flex-1 truncate">${escHtml(t.text)}</span>
              </div>`).join('') || '<p class="text-xs text-gray-300 text-center py-2">Free day</p>'}
          </div>
        </div>`;
    }).join('');
  } catch {}
}

// ── Goals ─────────────────────────────────────────────────────────────────────
async function loadGoals() {
  try {
    const goals = await api('GET', '/goals');
    const list = document.getElementById('goal-list');
    const empty = document.getElementById('goal-empty');
    if (goals.length === 0) { list.innerHTML = ''; empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');
    list.innerHTML = goals.map(g => {
      const pct = Math.min(100, g.target > 0 ? Math.round(g.current / g.target * 100) : 0);
      const done = pct >= 100;
      return `
        <div class="card slide-in">
          <div class="flex items-start justify-between gap-3 mb-3">
            <div class="flex-1">
              <div class="flex items-center gap-2">
                <h3 class="font-semibold text-gray-800 text-sm">${escHtml(g.title)}</h3>
                ${done ? '<span class="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-semibold">🎉 Done!</span>' : ''}
              </div>
              ${g.deadline ? `<p class="text-xs text-gray-400 mt-0.5">📅 Due ${g.deadline}</p>` : ''}
            </div>
            <button class="goal-del text-gray-300 hover:text-red-400 transition" data-id="${g.id}">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>
          <div class="flex items-center gap-3 mb-2">
            <input type="number" class="goal-progress-input inp text-sm !w-24" value="${g.current}" min="0" max="${g.target}" data-id="${g.id}" data-target="${g.target}"/>
            <span class="text-xs text-gray-500">/ ${g.target} ${escHtml(g.unit)}</span>
            <span class="text-xs font-bold text-indigo-600 ml-auto">${pct}%</span>
          </div>
          <div class="prog-track"><div class="prog-fill ${done ? 'bg-emerald-500' : ''}" style="width:${pct}%"></div></div>
        </div>`;
    }).join('');
  } catch {}
}

document.getElementById('goal-add-btn').addEventListener('click', async () => {
  const title = document.getElementById('goal-title').value.trim();
  const target = parseFloat(document.getElementById('goal-target').value);
  const unit = document.getElementById('goal-unit').value.trim();
  const deadline = document.getElementById('goal-deadline').value;
  if (!title || !target) return;
  await api('POST', '/goals', { title, target, unit, deadline: deadline || undefined });
  document.getElementById('goal-title').value = '';
  document.getElementById('goal-target').value = '';
  document.getElementById('goal-unit').value = '';
  document.getElementById('goal-deadline').value = '';
  await loadGoals();
  checkBadgesQuiet();
});

document.getElementById('goal-list').addEventListener('click', async e => {
  const btn = e.target.closest('.goal-del');
  if (btn) { await api('DELETE', `/goals/${btn.dataset.id}`); await loadGoals(); }
});

document.getElementById('goal-list').addEventListener('change', async e => {
  const inp = e.target.closest('.goal-progress-input');
  if (inp) {
    const val = parseFloat(inp.value);
    if (isNaN(val) || val < 0) return;
    await api('PATCH', `/goals/${inp.dataset.id}`, { current: val });
    await loadGoals();
    checkBadgesQuiet();
  }
});

// ── Analytics ─────────────────────────────────────────────────────────────────
let chartTasksDaily = null, chartTasksTag = null, chartExpenses30 = null, chartMood = null;

async function loadAnalytics() {
  try {
    const [byDay, byTag, expenses30, moodData] = await Promise.all([
      api('GET', '/analytics/tasks-by-day'),
      api('GET', '/analytics/tasks-by-tag'),
      api('GET', '/analytics/expenses-30days'),
      api('GET', '/analytics/mood-trend'),
    ]);

    if (chartTasksDaily) { chartTasksDaily.destroy(); chartTasksDaily = null; }
    chartTasksDaily = new Chart(document.getElementById('chart-tasks-daily').getContext('2d'), {
      type: 'bar',
      data: {
        labels: byDay.map(r => r.day.slice(5)),
        datasets: [
          { label: 'Total', data: byDay.map(r => r.total), backgroundColor: 'rgba(99,102,241,.4)', borderRadius: 4 },
          { label: 'Done', data: byDay.map(r => r.done), backgroundColor: 'rgba(99,102,241,.85)', borderRadius: 4 },
        ],
      },
      options: { responsive: true, plugins: { legend: { labels: { color: chartText() } } }, scales: { x: { ticks: { color: chartText() }, grid: { color: chartGrid() } }, y: { ticks: { color: chartText() }, grid: { color: chartGrid() } } } },
    });

    if (chartTasksTag) { chartTasksTag.destroy(); chartTasksTag = null; }
    chartTasksTag = new Chart(document.getElementById('chart-tasks-tag').getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: byTag.map(r => r.tag),
        datasets: [{ data: byTag.map(r => r.done), backgroundColor: ['rgba(99,102,241,.8)','rgba(245,158,11,.8)','rgba(16,185,129,.8)'], borderWidth: 0 }],
      },
      options: { responsive: true, plugins: { legend: { labels: { color: chartText() } } } },
    });

    if (chartExpenses30) { chartExpenses30.destroy(); chartExpenses30 = null; }
    chartExpenses30 = new Chart(document.getElementById('chart-expenses-30').getContext('2d'), {
      type: 'line',
      data: {
        labels: expenses30.map(r => r.day.slice(5)),
        datasets: [
          { label: 'Income', data: expenses30.map(r => r.income), borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,.1)', tension: 0.4, fill: true },
          { label: 'Expense', data: expenses30.map(r => r.expense), borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,.1)', tension: 0.4, fill: true },
        ],
      },
      options: { responsive: true, plugins: { legend: { labels: { color: chartText() } } }, scales: { x: { ticks: { color: chartText() }, grid: { color: chartGrid() } }, y: { ticks: { color: chartText() }, grid: { color: chartGrid() } } } },
    });

    if (chartMood) { chartMood.destroy(); chartMood = null; }
    const moodEmojis = { 1: '😡', 2: '😔', 3: '😐', 4: '🙂', 5: '😊' };
    chartMood = new Chart(document.getElementById('chart-mood').getContext('2d'), {
      type: 'line',
      data: {
        labels: moodData.map(r => r.date.slice(5)),
        datasets: [{
          label: 'Mood Score',
          data: moodData.map(r => r.score),
          borderColor: '#8b5cf6',
          backgroundColor: 'rgba(139,92,246,.15)',
          tension: 0.4,
          fill: true,
          pointRadius: 6,
          pointBackgroundColor: '#8b5cf6',
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { labels: { color: chartText() } }, tooltip: { callbacks: { label: ctx => ` ${moodEmojis[ctx.parsed.y] || ''} Score ${ctx.parsed.y}` } } },
        scales: {
          x: { ticks: { color: chartText() }, grid: { color: chartGrid() } },
          y: { min: 1, max: 5, ticks: { color: chartText(), callback: v => moodEmojis[v] || v }, grid: { color: chartGrid() } },
        },
      },
    });
  } catch (e) { console.error(e); }
}

document.getElementById('export-pdf-btn').addEventListener('click', () => {
  window.open('/api/export/weekly-report', '_blank');
});

// ── Habits ────────────────────────────────────────────────────────────────────
async function loadHabits() {
  const habits = await api('GET', '/habits');
  const list = document.getElementById('habit-list');
  const empty = document.getElementById('habit-empty');
  if (habits.length === 0) { list.innerHTML = ''; empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');
  list.innerHTML = habits.map(h => `
    <div class="card slide-in">
      <div class="flex items-center gap-3 mb-3">
        <button class="habit-toggle w-8 h-8 rounded-full border-2 flex items-center justify-center transition flex-shrink-0
          ${h.todayDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-gray-300 hover:border-emerald-400'}"
          data-id="${h.id}" data-done="${h.todayDone}">
          ${h.todayDone ? '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"/></svg>' : ''}
        </button>
        <div class="flex-1">
          <h3 class="font-semibold text-gray-800 text-sm">${escHtml(h.name)}</h3>
          <p class="text-xs text-gray-400">🔥 ${h.streak} day streak</p>
        </div>
        <button class="habit-delete text-gray-300 hover:text-red-400 transition" data-id="${h.id}">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
      </div>
      <div id="heatmap-${h.id}" class="flex flex-wrap gap-1"></div>
    </div>`).join('');

  for (const h of habits) {
    const logs = await api('GET', `/habits/${h.id}/logs`);
    const el = document.getElementById(`heatmap-${h.id}`);
    if (el) el.innerHTML = logs.map(({ date, done }) => `
      <div class="heatmap-cell ${done ? 'bg-emerald-500' : 'bg-gray-100'}" title="${date}: ${done?'Done':'Missed'}"></div>`).join('');
  }
}

document.getElementById('habit-add-btn').addEventListener('click', async () => {
  const input = document.getElementById('habit-input');
  const name = input.value.trim();
  if (!name) { input.focus(); return; }
  await api('POST', '/habits', { name });
  input.value = '';
  await loadHabits();
  checkBadgesQuiet();
});

document.getElementById('habit-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('habit-add-btn').click();
});

document.getElementById('habit-list').addEventListener('click', async e => {
  const toggle = e.target.closest('.habit-toggle');
  const del = e.target.closest('.habit-delete');
  if (toggle) {
    const done = toggle.dataset.done === 'true';
    await api(done ? 'DELETE' : 'POST', `/habits/${toggle.dataset.id}/log`);
    await loadHabits();
    checkBadgesQuiet();
  } else if (del) {
    await api('DELETE', `/habits/${del.dataset.id}`);
    await loadHabits();
  }
});

// ── Kanban ─────────────────────────────────────────────────────────────────────
let dragCardId = null;

async function loadKanban() {
  const cards = await api('GET', '/kanban');
  const cols = ['Idea','In Progress','Launched'];
  cols.forEach(col => {
    const colCards = cards.filter(c => c.column === col);
    const container = document.getElementById(`kanban-cards-${col}`);
    document.getElementById(`kanban-count-${col}`).textContent = colCards.length;
    container.innerHTML = colCards.map(c => `
      <div class="card !p-3 slide-in kanban-card cursor-grab select-none" draggable="true" data-id="${c.id}" data-col="${c.column}">
        <div class="flex items-start justify-between gap-2">
          <p class="text-sm font-medium text-gray-800 flex-1 leading-snug">${escHtml(c.title)}</p>
          <button class="kanban-delete text-gray-300 hover:text-red-400 transition flex-shrink-0 mt-0.5" data-id="${c.id}">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        ${c.notes ? `<p class="text-xs text-gray-400 mt-1.5 line-clamp-2">${escHtml(c.notes)}</p>` : ''}
        <div class="flex gap-1 mt-2 flex-wrap">
          ${cols.filter(cc=>cc!==col).map(cc =>
            `<button class="kanban-move text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 hover:bg-indigo-100 hover:text-indigo-600 transition border-none cursor-pointer" data-id="${c.id}" data-to="${cc}">→ ${cc}</button>`
          ).join('')}
        </div>
      </div>`).join('');
  });
  setupKanbanDrag();
}

function setupKanbanDrag() {
  document.querySelectorAll('.kanban-card').forEach(card => {
    card.addEventListener('dragstart', e => { dragCardId = card.dataset.id; card.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
    card.addEventListener('dragend', () => { card.classList.remove('dragging'); dragCardId = null; document.querySelectorAll('.kanban-col').forEach(c => c.classList.remove('drag-over')); });
  });
  document.querySelectorAll('.kanban-col').forEach(col => {
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('drag-over'); });
    col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
    col.addEventListener('drop', async e => {
      e.preventDefault(); col.classList.remove('drag-over');
      if (!dragCardId) return;
      await api('PATCH', `/kanban/${dragCardId}`, { column: col.dataset.col });
      await loadKanban();
    });
  });
}

document.getElementById('kanban-add-btn').addEventListener('click', async () => {
  const title = document.getElementById('kanban-input').value.trim();
  const column = document.getElementById('kanban-col-select').value;
  if (!title) { document.getElementById('kanban-input').focus(); return; }
  await api('POST', '/kanban', { title, column });
  document.getElementById('kanban-input').value = '';
  await loadKanban();
});

document.getElementById('kanban-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('kanban-add-btn').click();
});

document.querySelectorAll('.kanban-col').forEach(col => {
  col.addEventListener('click', async e => {
    const del = e.target.closest('.kanban-delete');
    const move = e.target.closest('.kanban-move');
    if (del) { await api('DELETE', `/kanban/${del.dataset.id}`); await loadKanban(); }
    else if (move) { await api('PATCH', `/kanban/${move.dataset.id}`, { column: move.dataset.to }); await loadKanban(); }
  });
});

// ── Ideas ─────────────────────────────────────────────────────────────────────
async function loadIdeas() {
  const ideas = await api('GET', '/ideas');
  const list = document.getElementById('idea-list');
  const empty = document.getElementById('idea-empty');
  if (ideas.length === 0) { list.innerHTML = ''; empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');
  list.innerHTML = ideas.map(idea => `
    <div class="card !p-4 flex gap-3 items-start slide-in idea-item">
      <div class="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center flex-shrink-0 mt-0.5">
        <svg class="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/></svg>
      </div>
      <div class="flex-1 min-w-0">
        <p class="text-sm text-gray-800 whitespace-pre-wrap">${escHtml(idea.text)}</p>
        <p class="text-xs text-gray-400 mt-1.5">${timeAgo(idea.createdAt)}</p>
      </div>
      <button class="idea-del text-gray-300 hover:text-red-400 transition p-1 flex-shrink-0" data-id="${idea.id}">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
      </button>
    </div>`).join('');
}

document.getElementById('idea-add-btn').addEventListener('click', async () => {
  const input = document.getElementById('idea-input');
  const text = input.value.trim();
  if (!text) { input.focus(); return; }
  await api('POST', '/ideas', { text });
  input.value = '';
  await loadIdeas();
});

document.getElementById('idea-input').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); document.getElementById('idea-add-btn').click(); }
});

document.getElementById('idea-list').addEventListener('click', async e => {
  const btn = e.target.closest('.idea-del');
  if (!btn) return;
  await api('DELETE', `/ideas/${btn.dataset.id}`);
  await loadIdeas();
});

// ── Profile ────────────────────────────────────────────────────────────────────
async function loadProfile() {
  try {
    const [{ user }, stats] = await Promise.all([
      api('GET', '/auth/me'),
      api('GET', '/profile/stats'),
    ]);
    document.getElementById('profile-name').textContent = user.name;
    document.getElementById('profile-email').textContent = user.email;
    document.getElementById('profile-since').textContent = `Member since ${new Date(user.created_at).toLocaleDateString([], { month:'long', year:'numeric' })}`;
    document.getElementById('profile-name-input').value = user.name;
    document.getElementById('stat-tasks-done').textContent = stats.tasksCompleted;
    document.getElementById('stat-net-savings').textContent = fmtRupee(stats.netSavings);
    document.getElementById('stat-habits').textContent = stats.habitsCount;
    document.getElementById('stat-goals').textContent = stats.goalsCompleted;
    loadBadges();
  } catch (e) { console.error(e); }
}

document.getElementById('profile-name-save').addEventListener('click', async () => {
  const name = document.getElementById('profile-name-input').value.trim();
  if (!name) return;
  try {
    const { user } = await api('PATCH', '/profile/name', { name });
    document.getElementById('profile-name').textContent = user.name;
    currentUser = user;
    const initials = user.name.split(' ').map(p=>p[0]).join('').toUpperCase().slice(0,2);
    document.getElementById('header-user-initials').textContent = initials;
    document.getElementById('profile-avatar-big').textContent = initials;
  } catch (e) { alert(e.message); }
});

// ── Badges ────────────────────────────────────────────────────────────────────
async function loadBadges() {
  try {
    const badges = await api('GET', '/badges');
    const grid = document.getElementById('badge-grid');
    const earned = badges.filter(b => b.unlocked).length;
    document.getElementById('badge-count-label').textContent = `${earned} / ${badges.length} earned`;
    grid.innerHTML = badges.map(b => `
      <div class="badge-item ${b.unlocked ? 'unlocked' : 'locked'}" title="${escHtml(b.desc)}">
        <div class="badge-icon" style="${b.unlocked ? '' : 'filter:grayscale(1)'}">${b.icon}</div>
        <div class="badge-name">${escHtml(b.name)}</div>
        <div class="badge-desc">${escHtml(b.desc)}</div>
        ${b.unlocked && b.unlocked_at ? `<div class="badge-date">Earned ${new Date(b.unlocked_at).toLocaleDateString([], { month:'short', day:'numeric' })}</div>` : ''}
      </div>`).join('');
  } catch {}
}

async function checkBadgesQuiet() {
  try {
    const { newBadges } = await api('POST', '/badges/check', {});
    if (newBadges && newBadges.length > 0) {
      const toast = document.getElementById('badge-toast');
      toast.textContent = `🏆 Badge unlocked: ${newBadges[0].name} ${newBadges[0].icon}`;
      toast.classList.add('show');
      setTimeout(() => toast.classList.remove('show'), 4000);
    }
  } catch {}
}

// ── Journal ────────────────────────────────────────────────────────────────────
let selectedMood = '😊';

document.querySelectorAll('.mood-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedMood = btn.dataset.mood;
  });
});

async function loadJournal() {
  try {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('journal-today-date').textContent = new Date().toLocaleDateString([], { weekday:'long', month:'long', day:'numeric' });

    const [todayEntry, history] = await Promise.all([
      api('GET', '/journal/today'),
      api('GET', '/journal'),
    ]);

    document.getElementById('journal-textarea').value = todayEntry.entry || '';
    selectedMood = todayEntry.mood || '😊';
    document.querySelectorAll('.mood-btn').forEach(b => {
      b.classList.toggle('selected', b.dataset.mood === selectedMood);
    });

    const pastEntries = history.filter(e => e.date !== today);
    const timeline = document.getElementById('journal-timeline');
    const empty = document.getElementById('journal-empty');
    if (pastEntries.length === 0) { timeline.innerHTML = ''; empty.classList.remove('hidden'); }
    else {
      empty.classList.add('hidden');
      timeline.innerHTML = pastEntries.map(e => `
        <div class="journal-entry-card">
          <div class="flex items-center gap-2 mb-2">
            <span class="text-xl">${escHtml(e.mood)}</span>
            <span class="text-xs font-semibold text-gray-700">${new Date(e.date).toLocaleDateString([], { weekday:'short', month:'short', day:'numeric' })}</span>
          </div>
          <p class="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">${escHtml(e.entry) || '<em class="text-gray-400">No entry written</em>'}</p>
        </div>`).join('');
    }
  } catch (e) { console.error(e); }
}

document.getElementById('journal-save-btn').addEventListener('click', async () => {
  const today = new Date().toISOString().split('T')[0];
  const entry = document.getElementById('journal-textarea').value.trim();
  try {
    await api('POST', '/journal', { date: today, entry, mood: selectedMood });
    const btn = document.getElementById('journal-save-btn');
    btn.textContent = '✓ Saved!';
    btn.style.background = '#10b981';
    setTimeout(() => { btn.textContent = 'Save Entry'; btn.style.background = ''; }, 2000);
    await loadJournal();
    checkBadgesQuiet();
  } catch (e) { alert(e.message); }
});

// ── Share Stats Card ──────────────────────────────────────────────────────────
document.getElementById('share-stats-btn').addEventListener('click', async () => {
  try {
    const stats = await api('GET', '/profile/share-stats');
    document.getElementById('share-user-name').textContent = `${stats.name}'s week in numbers`;
    document.getElementById('share-week-range').textContent = stats.weekRange;
    document.getElementById('share-tasks').textContent = `${stats.tasksDone}/${stats.totalTasks}`;
    document.getElementById('share-savings').textContent = fmtRupee(stats.netSavings);
    document.getElementById('share-habits').textContent = `${stats.habitLogs}/${stats.habits * 7}`;
    document.getElementById('share-journal').textContent = `${stats.journalDays}d`;
    document.getElementById('share-modal').classList.remove('hidden');
  } catch (e) { alert(e.message); }
});

document.getElementById('share-modal-close').addEventListener('click', () => {
  document.getElementById('share-modal').classList.add('hidden');
});

document.getElementById('share-modal').addEventListener('click', e => {
  if (e.target === document.getElementById('share-modal')) document.getElementById('share-modal').classList.add('hidden');
});

document.getElementById('share-download-btn').addEventListener('click', async () => {
  const card = document.getElementById('share-card');
  try {
    const canvas = await html2canvas(card, { scale: 2, backgroundColor: null, useCORS: true });
    const link = document.createElement('a');
    link.download = 'focusflow-week.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  } catch { alert('Download failed. Try again.'); }
});

document.getElementById('share-copy-btn').addEventListener('click', async () => {
  const tasksEl = document.getElementById('share-tasks').textContent;
  const savingsEl = document.getElementById('share-savings').textContent;
  const habitsEl = document.getElementById('share-habits').textContent;
  const journalEl = document.getElementById('share-journal').textContent;
  const range = document.getElementById('share-week-range').textContent;
  const text = `📊 My FocusFlow Weekly Stats (${range})\n✅ Tasks: ${tasksEl}\n💰 Saved: ${savingsEl}\n🔥 Habit Days: ${habitsEl}\n📖 Journal: ${journalEl}\n\nTracked with FocusFlow 🚀`;
  try {
    await navigator.clipboard.writeText(text);
    const btn = document.getElementById('share-copy-btn');
    btn.textContent = '✓ Copied!';
    setTimeout(() => { btn.textContent = '📋 Copy Stats'; }, 2000);
  } catch { alert('Could not copy to clipboard.'); }
});

// ── AI COACH ─────────────────────────────────────────────────────────────────
const aiFab = document.getElementById('ai-fab');
const aiPanel = document.getElementById('ai-panel');
let aiPanelOpen = false;
let chatHistory = JSON.parse(localStorage.getItem('ff_chat_history') || '[]');

function saveChatHistory() {
  localStorage.setItem('ff_chat_history', JSON.stringify(chatHistory.slice(-20)));
}

function toggleAiPanel() {
  aiPanelOpen = !aiPanelOpen;
  aiPanel.classList.toggle('closed', !aiPanelOpen);
  if (aiPanelOpen) document.getElementById('chat-input').focus();
}

aiFab.addEventListener('click', toggleAiPanel);
document.getElementById('ai-close').addEventListener('click', () => { aiPanelOpen = false; aiPanel.classList.add('closed'); });

function appendChatMessage(role, text) {
  const msgs = document.getElementById('chat-messages');
  const div = document.createElement('div');
  div.className = role === 'user' ? 'chat-msg-user slide-in' : 'chat-msg-ai slide-in';
  div.textContent = text;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
  return div;
}

async function sendChatMessage(userMsg) {
  const input = document.getElementById('chat-input');
  const msg = userMsg || input.value.trim();
  if (!msg) return;
  if (!userMsg) input.value = '';

  appendChatMessage('user', msg);
  chatHistory.push({ role: 'user', content: msg });

  const loadDiv = appendChatMessage('ai', '');
  loadDiv.innerHTML = '<span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>';

  try {
    const data = await api('POST', '/ai/chat', {
      message: msg,
      messages: chatHistory.slice(-10),
      sessions: getSessionCount(),
    });

    loadDiv.innerHTML = '';
    loadDiv.textContent = data.reply;
    chatHistory.push({ role: 'assistant', content: data.reply });
    saveChatHistory();

    if (data.action) {
      if (data.action.type === 'create_task') {
        await loadTasks();
        if (activeTab === 'dashboard') await loadDashboard();
        const notice = appendChatMessage('ai', `✅ Created task: "${data.action.text}"`);
        notice.style.fontSize = '0.75rem';
        notice.style.color = '#10b981';
      } else if (data.action.type === 'create_goal') {
        await loadGoals();
        const notice = appendChatMessage('ai', `🎯 Created goal: "${data.action.title}"`);
        notice.style.fontSize = '0.75rem';
        notice.style.color = '#6366f1';
      }
    }
  } catch (err) {
    loadDiv.innerHTML = '';
    loadDiv.textContent = '⚠️ Could not reach AI. Check your API key.';
  }
  document.getElementById('chat-messages').scrollTop = document.getElementById('chat-messages').scrollHeight;
}

document.getElementById('chat-send').addEventListener('click', () => sendChatMessage());
document.getElementById('chat-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') sendChatMessage();
});

// Restore chat history in UI
function restoreChatHistory() {
  const msgs = document.getElementById('chat-messages');
  if (chatHistory.length === 0) return;
  chatHistory.slice(-10).forEach(m => {
    const div = document.createElement('div');
    div.className = m.role === 'user' ? 'chat-msg-user' : 'chat-msg-ai';
    div.textContent = m.content;
    msgs.appendChild(div);
  });
  msgs.scrollTop = msgs.scrollHeight;
}

// ── Morning Briefing ──────────────────────────────────────────────────────────
async function checkMorningBriefing() {
  const today = new Date().toDateString();
  const lastBriefing = localStorage.getItem('ff_briefing_date');
  if (lastBriefing === today) return;

  try {
    const { briefing } = await api('GET', '/ai/morning-briefing');
    localStorage.setItem('ff_briefing_date', today);

    setTimeout(() => {
      aiPanelOpen = true;
      aiPanel.classList.remove('closed');
      chatHistory.push({ role: 'assistant', content: briefing });
      saveChatHistory();
      appendChatMessage('ai', briefing);
    }, 1500);
  } catch {}
}

// ── App Init ──────────────────────────────────────────────────────────────────
async function initApp() {
  restoreChatHistory();
  await Promise.all([
    loadDashboard(),
    loadTasks(),
    loadExpenses(),
    loadIdeas(),
    loadKanban(),
  ]);
  checkMorningBriefing();
  checkBadgesQuiet();
}

// ── Bootstrap ─────────────────────────────────────────────────────────────────
checkSession();
