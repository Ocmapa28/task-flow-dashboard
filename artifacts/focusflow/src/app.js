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
  if (res.status === 401) { showAuth(); throw new Error('Unauthorized'); }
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

// ── Auth ──────────────────────────────────────────────────────────────────────
const authWrapper = document.getElementById('auth-wrapper');
const appWrapper = document.getElementById('app-wrapper');
const loginPage = document.getElementById('login-page');
const signupPage = document.getElementById('signup-page');

function showAuth() {
  authWrapper.style.display = 'flex';
  appWrapper.style.display = 'none';
  currentUser = null;
}

function showApp(user) {
  currentUser = user;
  authWrapper.style.display = 'none';
  appWrapper.style.display = 'flex';
  appWrapper.classList.remove('hidden');
  // Update header user initials
  const initials = (user.name || 'U').split(' ').map(p => p[0]).join('').toUpperCase().slice(0,2);
  document.getElementById('header-user-initials').textContent = initials;
  document.getElementById('profile-avatar-big').textContent = initials;
}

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
  showAuth();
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
    showAuth();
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
  ideas:'Idea Vault', profile:'Profile',
};

function switchTab(tab) {
  activeTab = tab;
  navItems.forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  sections.forEach(s => s.classList.remove('active'));
  const sec = document.getElementById(`tab-${tab}`);
  if (sec) sec.classList.add('active');
  document.getElementById('page-title').textContent = pageTitles[tab] || tab;
  // Close sidebar only when in mobile open state
  if (sidebar.classList.contains('open')) closeSidebar();
  // Lazy load
  if (tab === 'expenses') loadExpenses();
  if (tab === 'weekly') loadWeekly();
  if (tab === 'goals') loadGoals();
  if (tab === 'analytics') loadAnalytics();
  if (tab === 'habits') loadHabits();
  if (tab === 'kanban') loadKanban();
  if (tab === 'profile') loadProfile();
  if (tab === 'dashboard') loadDashboard();
}

navItems.forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// Sidebar toggle (works on both desktop and mobile)
const sidebar = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebar-overlay');

function openSidebar() {
  document.body.classList.remove('sidebar-collapsed');
  sidebar.classList.add('open');
  sidebarOverlay.classList.add('show');
}
function closeSidebar() {
  document.body.classList.add('sidebar-collapsed');
  sidebar.classList.remove('open');
  sidebarOverlay.classList.remove('show');
}
function toggleSidebar() {
  if (document.body.classList.contains('sidebar-collapsed') || sidebar.classList.contains('open') === false && window.innerWidth <= 768) {
    openSidebar();
  } else {
    closeSidebar();
  }
}

document.getElementById('hamburger').addEventListener('click', toggleSidebar);
document.getElementById('sidebar-close-btn').addEventListener('click', closeSidebar);
sidebarOverlay.addEventListener('click', closeSidebar);

// ── Notifications ─────────────────────────────────────────────────────────────
async function loadNotifications() {
  try {
    const notes = await api('GET', '/dashboard/notifications');
    const area = document.getElementById('notification-area');
    if (notes.length === 0) { area.innerHTML = ''; return; }
    area.innerHTML = notes.map(n => `
      <div class="notif notif-${n.type}">
        <span class="notif-msg">${escHtml(n.message)}</span>
        <button class="notif-close" onclick="this.closest('.notif').remove()" aria-label="Dismiss">
          <svg style="width:.875rem;height:.875rem;" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
      </div>
    `).join('');
  } catch { /* silent */ }
}

// ── DASHBOARD ─────────────────────────────────────────────────────────────────
async function loadDashboard() {
  try {
    const [summary, tasks, goals, habits] = await Promise.all([
      api('GET', '/dashboard/summary'),
      api('GET', '/tasks'),
      api('GET', '/goals'),
      api('GET', '/habits'),
    ]);
    const sessions = getSessionCount();
    document.getElementById('dash-sessions').textContent = sessions;
    document.getElementById('dash-task-completed').textContent = summary.todayTaskCompleted;
    document.getElementById('dash-task-total').textContent = summary.todayTaskTotal;
    const pct = summary.todayTaskTotal > 0 ? Math.round((summary.todayTaskCompleted / summary.todayTaskTotal) * 100) : 0;
    document.getElementById('dash-task-bar').style.width = pct + '%';
    document.getElementById('dash-balance').textContent = fmtRupee(summary.balance);
    document.getElementById('dash-goals').textContent = goals.filter(g => g.current < g.target).length;

    const recent = document.getElementById('dash-recent-tasks');
    if (tasks.length === 0) {
      recent.innerHTML = '<p class="text-sm text-gray-400">No tasks yet. Head to Tasks to add some.</p>';
    } else {
      recent.innerHTML = tasks.slice(0,5).map(t => {
        const overdue = isOverdue(t.due_date) && !t.completed;
        return `
        <div class="flex items-center gap-2.5 py-1.5 border-b border-gray-50 last:border-0">
          <span class="w-3.5 h-3.5 rounded-full flex-shrink-0 ${t.completed ? 'bg-indigo-500' : 'border-2 border-gray-300'}"></span>
          <span class="text-sm ${t.completed ? 'line-through text-gray-400' : overdue ? 'text-red-600 font-medium' : 'text-gray-700'} flex-1 truncate">${escHtml(t.text)}</span>
          <span class="text-xs px-2 py-0.5 rounded-full font-medium tag-${t.tag}">${t.tag}</span>
        </div>`;
      }).join('');
    }

    const dashHabits = document.getElementById('dash-habits');
    if (habits.length === 0) {
      dashHabits.innerHTML = '<p class="text-sm text-gray-400">No habits tracked yet.</p>';
    } else {
      dashHabits.innerHTML = habits.map(h => `
        <span class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium ${h.todayDone ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}">
          ${h.todayDone ? '✓' : '○'} ${escHtml(h.name)}
        </span>`).join('');
    }

    await loadNotifications();
  } catch (e) { console.error(e); }
}

// ── TASKS ─────────────────────────────────────────────────────────────────────
let tasks = [];
let taskFilter = 'all';

function renderTasks() {
  const list = document.getElementById('task-list');
  const empty = document.getElementById('task-empty');
  let filtered = [...tasks];
  const today = new Date().toDateString();

  if (taskFilter === 'done') filtered = tasks.filter(t => t.completed);
  else if (taskFilter === 'pending') filtered = tasks.filter(t => !t.completed);
  else if (taskFilter === 'overdue') filtered = tasks.filter(t => !t.completed && isOverdue(t.due_date));
  else if (taskFilter === 'High') filtered = tasks.filter(t => t.priority === 'High');
  else if (['Study','Business','Personal'].includes(taskFilter)) filtered = tasks.filter(t => t.tag === taskFilter);

  if (filtered.length === 0) { list.innerHTML = ''; empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');

  list.innerHTML = filtered.map(t => {
    const overdue = isOverdue(t.due_date) && !t.completed;
    return `
    <div class="card !p-3.5 flex items-center gap-3 slide-in group">
      <button class="task-toggle flex-shrink-0 w-5 h-5 rounded-full border-2 ${t.completed ? 'bg-indigo-500 border-indigo-500' : 'border-gray-300 hover:border-indigo-400'} transition flex items-center justify-center" data-id="${t.id}">
        ${t.completed ? '<svg class="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"/></svg>' : ''}
      </button>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-sm font-medium ${t.completed ? 'line-through text-gray-400' : overdue ? 'text-red-600' : 'text-gray-800'}">${escHtml(t.text)}</span>
          ${overdue ? '<span class="text-xs font-bold text-red-500 bg-red-50 px-1.5 py-0.5 rounded-md">OVERDUE</span>' : ''}
        </div>
        <div class="flex items-center gap-2 mt-0.5 flex-wrap">
          <span class="text-xs px-2 py-0.5 rounded-full font-medium tag-${t.tag}">${t.tag}</span>
          <span class="text-xs px-2 py-0.5 rounded-full font-medium pri-${t.priority}">${t.priority}</span>
          ${t.due_date ? `<span class="text-xs text-gray-400">📅 ${t.due_date}</span>` : ''}
        </div>
      </div>
      <select class="task-day-select text-xs border border-gray-200 rounded-lg px-1.5 py-1 bg-gray-50/80 text-gray-500 hidden sm:block" data-id="${t.id}">
        <option value="">No day</option>
        ${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => `<option value="${d}" ${t.week_day===d?'selected':''}>${d}</option>`).join('')}
      </select>
      <button class="task-delete text-gray-300 hover:text-red-400 transition p-1 opacity-0 group-hover:opacity-100 flex-shrink-0" data-id="${t.id}">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
      </button>
    </div>`;
  }).join('');
}

async function loadTasks() {
  tasks = await api('GET', '/tasks');
  renderTasks();
}

document.getElementById('task-add-btn').addEventListener('click', async () => {
  const input = document.getElementById('task-input');
  const tag = document.getElementById('task-tag').value;
  const priority = document.getElementById('task-priority').value;
  const due_date = document.getElementById('task-due').value || null;
  const text = input.value.trim();
  if (!text) { input.focus(); return; }
  await api('POST', '/tasks', { text, tag, priority, due_date });
  input.value = '';
  document.getElementById('task-due').value = '';
  await loadTasks();
});

document.getElementById('task-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('task-add-btn').click();
});

document.getElementById('task-list').addEventListener('click', async e => {
  const toggle = e.target.closest('.task-toggle');
  const del = e.target.closest('.task-delete');
  if (toggle) {
    const id = Number(toggle.dataset.id);
    const task = tasks.find(t => t.id === id);
    await api('PATCH', `/tasks/${id}`, { completed: !task.completed });
    await loadTasks();
  } else if (del) {
    await api('DELETE', `/tasks/${del.dataset.id}`);
    await loadTasks();
  }
});

document.getElementById('task-list').addEventListener('change', async e => {
  const sel = e.target.closest('.task-day-select');
  if (sel) await api('PATCH', `/tasks/${sel.dataset.id}/week-day`, { weekDay: sel.value });
});

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    taskFilter = btn.dataset.filter;
    renderTasks();
  });
});

// ── POMODORO ──────────────────────────────────────────────────────────────────
const FOCUS_SECS = 25 * 60, BREAK_SECS = 5 * 60;
let timerMode = 'focus', totalSecs = FOCUS_SECS, remainingSecs = FOCUS_SECS;
let timerInterval = null, timerRunning = false;

function getSessionCount() { return parseInt(localStorage.getItem('ff_sessions_' + new Date().toDateString()) || '0', 10); }
function incrementSessionCount() {
  const key = 'ff_sessions_' + new Date().toDateString();
  const n = getSessionCount() + 1;
  localStorage.setItem(key, String(n));
  return n;
}

function updateTimerDisplay() {
  const m = String(Math.floor(remainingSecs / 60)).padStart(2,'0');
  const s = String(remainingSecs % 60).padStart(2,'0');
  document.getElementById('timer-display').textContent = `${m}:${s}`;
  document.getElementById('timer-circle').style.strokeDashoffset = String(283 * (1 - remainingSecs / totalSecs));
  document.title = timerRunning ? `${m}:${s} – FocusFlow` : 'FocusFlow';
}

function setTimerMode(mode) {
  timerMode = mode; stopTimer();
  if (mode === 'focus') {
    totalSecs = remainingSecs = FOCUS_SECS;
    document.getElementById('timer-circle').style.stroke = '#6366f1';
    document.getElementById('timer-mode-label').textContent = 'Focus';
    document.getElementById('mode-focus').className = 'btn text-sm font-semibold px-5 py-2 rounded-lg bg-indigo-500 text-white';
    document.getElementById('mode-break').className = 'text-sm font-semibold px-5 py-2 rounded-lg text-gray-500 cursor-pointer border-none bg-transparent hover:bg-gray-200 transition';
  } else {
    totalSecs = remainingSecs = BREAK_SECS;
    document.getElementById('timer-circle').style.stroke = '#10b981';
    document.getElementById('timer-mode-label').textContent = 'Break';
    document.getElementById('mode-focus').className = 'text-sm font-semibold px-5 py-2 rounded-lg text-gray-500 cursor-pointer border-none bg-transparent hover:bg-gray-200 transition';
    document.getElementById('mode-break').className = 'btn text-sm font-semibold px-5 py-2 rounded-lg bg-emerald-500 text-white';
  }
  updateTimerDisplay();
}

function startTimer() {
  if (timerRunning) return; timerRunning = true;
  document.getElementById('timer-start').textContent = 'Pause';
  timerInterval = setInterval(() => {
    remainingSecs--; updateTimerDisplay();
    if (remainingSecs <= 0) {
      clearInterval(timerInterval); timerRunning = false;
      document.getElementById('timer-start').textContent = 'Start';
      if (timerMode === 'focus') {
        const n = incrementSessionCount();
        document.getElementById('session-count').textContent = String(n);
        document.getElementById('dash-sessions').textContent = String(n);
        alert('🎉 Focus session complete! Take a break.');
        setTimerMode('break');
      } else { alert('Break over! Ready to focus again?'); setTimerMode('focus'); }
    }
  }, 1000);
}
function pauseTimer() { clearInterval(timerInterval); timerRunning = false; document.getElementById('timer-start').textContent = 'Resume'; }
function stopTimer() { clearInterval(timerInterval); timerRunning = false; document.getElementById('timer-start').textContent = 'Start'; }

document.getElementById('timer-start').addEventListener('click', () => { if (timerRunning) pauseTimer(); else startTimer(); });
document.getElementById('timer-reset').addEventListener('click', () => setTimerMode(timerMode));
document.getElementById('mode-focus').addEventListener('click', () => setTimerMode('focus'));
document.getElementById('mode-break').addEventListener('click', () => setTimerMode('break'));
document.getElementById('session-count').textContent = String(getSessionCount());

// ── EXPENSES ──────────────────────────────────────────────────────────────────
let expenseChart = null;

async function loadExpenses() {
  const [expenses, balance, chartData] = await Promise.all([
    api('GET', '/expenses'),
    api('GET', '/expenses/balance'),
    api('GET', '/expenses/last-7-days'),
  ]);

  document.getElementById('exp-balance').textContent = fmtRupee(balance.balance);
  document.getElementById('exp-balance').className = `text-2xl font-bold ${balance.balance >= 0 ? 'text-gray-900' : 'text-red-600'}`;
  document.getElementById('exp-income').textContent = fmtRupee(balance.totalIncome);
  document.getElementById('exp-expense').textContent = fmtRupee(balance.totalExpense);

  const list = document.getElementById('expense-list');
  const empty = document.getElementById('expense-empty');
  if (expenses.length === 0) { list.innerHTML = ''; empty.classList.remove('hidden'); }
  else {
    empty.classList.add('hidden');
    list.innerHTML = expenses.map(e => `
      <div class="flex items-center gap-3 py-2.5 border-b border-gray-50 last:border-0 group">
        <div class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold ${e.type==='income'?'bg-emerald-100 text-emerald-600':'bg-red-100 text-red-500'}">${e.type==='income'?'↑':'↓'}</div>
        <div class="flex-1 min-w-0">
          <p class="text-sm font-medium text-gray-800 truncate">${escHtml(e.label)}</p>
          <p class="text-xs text-gray-400">${formatDate(e.createdAt)}</p>
        </div>
        <span class="font-semibold text-sm ${e.type==='income'?'text-emerald-600':'text-red-500'}">${e.type==='income'?'+':'-'}${fmtRupee(e.amount).replace('-','')}</span>
        <button class="exp-delete text-gray-300 hover:text-red-400 transition opacity-0 group-hover:opacity-100 p-1" data-id="${e.id}">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
      </div>`).join('');
  }
  renderExpenseChart(chartData);
}

function renderExpenseChart(data) {
  const ctx = document.getElementById('expense-chart')?.getContext('2d');
  if (!ctx) return;
  const days = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate()-i); days.push(d.toISOString().split('T')[0]); }
  const labels = days.map(d => new Date(d).toLocaleDateString([],{month:'short',day:'numeric'}));
  const inc = days.map(day => { const f = data.find(d => d.date===day); return f ? f.income : 0; });
  const exp = days.map(day => { const f = data.find(d => d.date===day); return f ? f.expense : 0; });
  if (expenseChart) expenseChart.destroy();
  expenseChart = new Chart(ctx, {
    type:'bar',
    data:{ labels, datasets:[
      { label:'Income', data:inc, backgroundColor:'rgba(16,185,129,.75)', borderRadius:6 },
      { label:'Expense', data:exp, backgroundColor:'rgba(239,68,68,.75)', borderRadius:6 },
    ]},
    options:{ responsive:true, plugins:{ legend:{ labels:{ color:chartText(), font:{family:'Inter',size:11} } } },
      scales:{ y:{ beginAtZero:true, ticks:{ callback:v=>'₹'+v, color:chartText() }, grid:{ color:chartGrid() } }, x:{ grid:{ display:false }, ticks:{ color:chartText() } } } }
  });
}

document.getElementById('exp-add-btn').addEventListener('click', async () => {
  const label = document.getElementById('exp-label').value.trim();
  const amount = parseFloat(document.getElementById('exp-amount').value);
  const type = document.getElementById('exp-type').value;
  if (!label || isNaN(amount) || amount <= 0) { alert('Please enter a label and a valid amount.'); return; }
  await api('POST', '/expenses', { label, amount, type });
  document.getElementById('exp-label').value = '';
  document.getElementById('exp-amount').value = '';
  await loadExpenses();
});

document.getElementById('expense-list').addEventListener('click', async e => {
  const btn = e.target.closest('.exp-delete');
  if (!btn) return;
  await api('DELETE', `/expenses/${btn.dataset.id}`);
  await loadExpenses();
});

// ── WEEKLY ────────────────────────────────────────────────────────────────────
async function loadWeekly() {
  const plan = await api('GET', '/weekly');
  const DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const todayAbbr = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date().getDay()];
  document.getElementById('weekly-grid').innerHTML = DAYS.map(day => {
    const dayTasks = plan[day] || [];
    const isToday = day === todayAbbr;
    return `
      <div class="card ${isToday ? 'ring-2 ring-indigo-400' : ''}">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-semibold text-sm ${isToday ? 'text-indigo-600' : 'text-gray-700'}">${day}${isToday?' · Today':''}</h3>
          <span class="text-xs bg-gray-100 text-gray-500 rounded-full px-2 py-0.5">${dayTasks.length}</span>
        </div>
        <div class="space-y-1.5">
          ${dayTasks.length === 0
            ? `<div class="empty-state !py-4 !gap-2"><svg class="w-6 h-6 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"/></svg><p class="text-xs text-gray-300">No tasks</p></div>`
            : dayTasks.map(t => `
              <div class="flex items-center gap-1.5 text-xs ${t.completed?'line-through text-gray-400':'text-gray-700'}">
                <span class="w-2 h-2 rounded-full flex-shrink-0 ${t.completed?'bg-emerald-400':'bg-indigo-400'}"></span>
                <span class="truncate flex-1">${escHtml(t.text)}</span>
                <span class="tag-${t.tag} text-xs px-1.5 py-0.5 rounded-full flex-shrink-0">${t.tag.slice(0,3)}</span>
              </div>`).join('')}
        </div>
      </div>`;
  }).join('');
}

// ── GOALS ─────────────────────────────────────────────────────────────────────
async function loadGoals() {
  const goals = await api('GET', '/goals');
  const list = document.getElementById('goal-list');
  const empty = document.getElementById('goal-empty');
  if (goals.length === 0) { list.innerHTML = ''; empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');
  list.innerHTML = goals.map(g => {
    const pct = g.target > 0 ? Math.min(100, Math.round((g.current/g.target)*100)) : 0;
    const done = pct >= 100;
    const daysLeft = g.deadline ? Math.ceil((new Date(g.deadline)-new Date())/86400000) : null;
    return `
      <div class="card slide-in">
        <div class="flex items-start justify-between gap-3 mb-3">
          <div class="flex-1 min-w-0">
            <h3 class="font-semibold text-gray-800 truncate">${escHtml(g.title)}</h3>
            <p class="text-xs text-gray-400 mt-0.5">${g.current} / ${g.target} ${escHtml(g.unit)}${daysLeft!==null?` · ${daysLeft>0?daysLeft+' days left':daysLeft===0?'Due today':'Overdue!'}`:''}</p>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-lg font-bold ${done?'text-emerald-500':'text-indigo-600'}">${pct}%</span>
            <button class="goal-delete text-gray-300 hover:text-red-400 transition" data-id="${g.id}">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>
        </div>
        <div class="prog-track mb-3"><div class="prog-fill ${done?'!bg-emerald-500':''}" style="width:${pct}%"></div></div>
        <div class="flex gap-2">
          <input type="number" class="goal-progress-input inp flex-1 text-sm" placeholder="Update progress" min="0" max="${g.target}" data-id="${g.id}" value="${g.current}"/>
          <button class="goal-update-btn btn btn-primary text-xs px-4" data-id="${g.id}">Update</button>
        </div>
      </div>`;
  }).join('');
}

document.getElementById('goal-add-btn').addEventListener('click', async () => {
  const title = document.getElementById('goal-title').value.trim();
  const target = parseFloat(document.getElementById('goal-target').value);
  const unit = document.getElementById('goal-unit').value.trim();
  const deadline = document.getElementById('goal-deadline').value;
  if (!title || isNaN(target) || target <= 0) { alert('Please enter a title and valid target.'); return; }
  await api('POST', '/goals', { title, target, unit, deadline: deadline||null });
  document.getElementById('goal-title').value = '';
  document.getElementById('goal-target').value = '';
  document.getElementById('goal-unit').value = '';
  document.getElementById('goal-deadline').value = '';
  await loadGoals();
});

document.getElementById('goal-list').addEventListener('click', async e => {
  const del = e.target.closest('.goal-delete');
  const upd = e.target.closest('.goal-update-btn');
  if (del) { await api('DELETE', `/goals/${del.dataset.id}`); await loadGoals(); }
  else if (upd) {
    const input = document.querySelector(`.goal-progress-input[data-id="${upd.dataset.id}"]`);
    const val = parseFloat(input.value);
    if (isNaN(val)) return;
    await api('PATCH', `/goals/${upd.dataset.id}`, { current: val });
    await loadGoals();
  }
});

// ── ANALYTICS ─────────────────────────────────────────────────────────────────
let chartTasksDaily=null, chartTasksTag=null, chartExpenses30=null;

async function loadAnalytics() {
  const [byDay, byTag, byExpense] = await Promise.all([
    api('GET', '/analytics/tasks-by-day'),
    api('GET', '/analytics/tasks-by-tag'),
    api('GET', '/analytics/expenses-30days'),
  ]);

  const days7 = [];
  for (let i=6;i>=0;i--) { const d=new Date(); d.setDate(d.getDate()-i); days7.push(d.toISOString().split('T')[0]); }
  const dayLabels = days7.map(d => new Date(d).toLocaleDateString([],{month:'short',day:'numeric'}));
  const totalArr = days7.map(d => { const r=byDay.find(x=>x.day===d); return r?r.total:0; });
  const doneArr = days7.map(d => { const r=byDay.find(x=>x.day===d); return r?r.done:0; });

  const ctx1 = document.getElementById('chart-tasks-daily')?.getContext('2d');
  if (ctx1) {
    if (chartTasksDaily) chartTasksDaily.destroy();
    chartTasksDaily = new Chart(ctx1, {
      type:'bar', data:{ labels:dayLabels, datasets:[
        { label:'Total', data:totalArr, backgroundColor:'rgba(99,102,241,.2)', borderRadius:5 },
        { label:'Done', data:doneArr, backgroundColor:'rgba(99,102,241,.8)', borderRadius:5 },
      ]},
      options:{ responsive:true, plugins:{ legend:{ labels:{ color:chartText(), font:{size:11} } } },
        scales:{ y:{ beginAtZero:true, ticks:{ stepSize:1, color:chartText() }, grid:{ color:chartGrid() } }, x:{ grid:{display:false}, ticks:{color:chartText()} } } }
    });
  }

  const ctx2 = document.getElementById('chart-tasks-tag')?.getContext('2d');
  if (ctx2) {
    if (chartTasksTag) chartTasksTag.destroy();
    const tagLabels = byTag.map(t => `${t.tag} (${t.done}/${t.total})`);
    const tagData = byTag.map(t => t.total>0 ? Math.round((t.done/t.total)*100) : 0);
    chartTasksTag = new Chart(ctx2, {
      type:'doughnut',
      data:{ labels:tagLabels.length?tagLabels:['No data'], datasets:[{ data:tagData.length?tagData:[1], backgroundColor:['rgba(99,102,241,.8)','rgba(245,158,11,.8)','rgba(16,185,129,.8)','rgba(200,200,200,.4)'], borderWidth:0 }] },
      options:{ responsive:true, plugins:{ legend:{ position:'bottom', labels:{ color:chartText(), font:{size:11} } } } }
    });
  }

  const days30 = [];
  for (let i=29;i>=0;i--) { const d=new Date(); d.setDate(d.getDate()-i); days30.push(d.toISOString().split('T')[0]); }
  const exp30Labels = days30.map(d => new Date(d).toLocaleDateString([],{month:'short',day:'numeric'}));
  const incArr = days30.map(d => { const r=byExpense.find(x=>x.day===d); return r?r.income:0; });
  const expArr = days30.map(d => { const r=byExpense.find(x=>x.day===d); return r?r.expense:0; });

  const ctx3 = document.getElementById('chart-expenses-30')?.getContext('2d');
  if (ctx3) {
    if (chartExpenses30) chartExpenses30.destroy();
    chartExpenses30 = new Chart(ctx3, {
      type:'line',
      data:{ labels:exp30Labels, datasets:[
        { label:'Income', data:incArr, borderColor:'#10b981', backgroundColor:'rgba(16,185,129,.08)', tension:.4, pointRadius:2, fill:true },
        { label:'Expense', data:expArr, borderColor:'#ef4444', backgroundColor:'rgba(239,68,68,.08)', tension:.4, pointRadius:2, fill:true },
      ]},
      options:{ responsive:true, plugins:{ legend:{ labels:{ color:chartText(), font:{size:11} } } },
        scales:{ y:{ beginAtZero:true, ticks:{ callback:v=>'₹'+v, color:chartText() }, grid:{ color:chartGrid() } }, x:{ grid:{display:false}, ticks:{ color:chartText(), maxTicksLimit:8 } } } }
    });
  }
}

document.getElementById('export-pdf-btn').addEventListener('click', () => {
  window.open('/api/export/weekly-report', '_blank');
});

// ── HABITS ────────────────────────────────────────────────────────────────────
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
  } else if (del) {
    await api('DELETE', `/habits/${del.dataset.id}`);
    await loadHabits();
  }
});

// ── KANBAN ────────────────────────────────────────────────────────────────────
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
    card.addEventListener('dragstart', e => {
      dragCardId = card.dataset.id; card.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move';
    });
    card.addEventListener('dragend', () => {
      card.classList.remove('dragging'); dragCardId = null;
      document.querySelectorAll('.kanban-col').forEach(c => c.classList.remove('drag-over'));
    });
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

// ── IDEAS ─────────────────────────────────────────────────────────────────────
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

// ── PROFILE ───────────────────────────────────────────────────────────────────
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

// ── AI COACH ─────────────────────────────────────────────────────────────────
const aiFab = document.getElementById('ai-fab');
const aiPanel = document.getElementById('ai-panel');
let aiPanelOpen = false;

function toggleAiPanel() {
  aiPanelOpen = !aiPanelOpen;
  aiPanel.classList.toggle('closed', !aiPanelOpen);
  if (aiPanelOpen) document.getElementById('chat-input').focus();
}

aiFab.addEventListener('click', toggleAiPanel);
document.getElementById('ai-close').addEventListener('click', () => { aiPanelOpen = false; aiPanel.classList.add('closed'); });

async function sendChatMessage() {
  const input = document.getElementById('chat-input');
  const msg = input.value.trim();
  if (!msg) return;
  input.value = '';

  const msgs = document.getElementById('chat-messages');
  const userDiv = document.createElement('div');
  userDiv.className = 'chat-msg-user slide-in';
  userDiv.textContent = msg;
  msgs.appendChild(userDiv);

  // Typing animation
  const loadDiv = document.createElement('div');
  loadDiv.className = 'chat-msg-ai slide-in';
  loadDiv.innerHTML = '<span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>';
  msgs.appendChild(loadDiv);
  msgs.scrollTop = msgs.scrollHeight;

  try {
    const data = await api('POST', '/ai/chat', { message: msg, context: { sessions: getSessionCount() } });
    loadDiv.innerHTML = '';
    loadDiv.textContent = data.reply;
  } catch (err) {
    loadDiv.innerHTML = '';
    loadDiv.textContent = '⚠️ Could not reach AI. Check your API key.';
  }
  msgs.scrollTop = msgs.scrollHeight;
}

document.getElementById('chat-send').addEventListener('click', sendChatMessage);
document.getElementById('chat-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') sendChatMessage();
});

// ── App Init ──────────────────────────────────────────────────────────────────
async function initApp() {
  await Promise.all([
    loadDashboard(),
    loadTasks(),
    loadExpenses(),
    loadIdeas(),
    loadKanban(),
  ]);
}

// ── Bootstrap ─────────────────────────────────────────────────────────────────
checkSession();
