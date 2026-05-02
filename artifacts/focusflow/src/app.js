// ── Helpers ──────────────────────────────────────────────────────────────────
const API = '/api';

async function api(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${API}${path}`, opts);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

function fmtRupee(n) {
  const abs = Math.abs(n).toFixed(2);
  return (n < 0 ? '-₹' : '₹') + abs;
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
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Date header ───────────────────────────────────────────────────────────────
document.getElementById('current-date').textContent = new Date().toLocaleDateString([], {
  weekday: 'long', month: 'long', day: 'numeric'
});

// ── Dark Mode ─────────────────────────────────────────────────────────────────
const html = document.documentElement;
const darkToggle = document.getElementById('dark-toggle');
const iconSun = document.getElementById('icon-sun');
const iconMoon = document.getElementById('icon-moon');

function applyDark(on) {
  if (on) {
    html.classList.add('dark');
    iconSun.classList.remove('hidden');
    iconMoon.classList.add('hidden');
  } else {
    html.classList.remove('dark');
    iconSun.classList.add('hidden');
    iconMoon.classList.remove('hidden');
  }
}

let isDark = localStorage.getItem('ff_dark') === '1';
applyDark(isDark);

darkToggle.addEventListener('click', () => {
  isDark = !isDark;
  localStorage.setItem('ff_dark', isDark ? '1' : '0');
  applyDark(isDark);
  // Re-render charts for dark mode
  renderChartColors();
});

function chartTextColor() { return isDark ? '#94a3b8' : '#6b7280'; }
function chartGridColor() { return isDark ? '#1e2535' : '#f3f4f6'; }

// ── Tab Navigation ────────────────────────────────────────────────────────────
const tabBtns = document.querySelectorAll('.tab-btn');
const sections = document.querySelectorAll('.section');
let activeTab = 'dashboard';

tabBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    activeTab = tab;
    tabBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    sections.forEach(s => s.classList.remove('active'));
    document.getElementById(`tab-${tab}`).classList.add('active');
    if (tab === 'expenses') loadExpenses();
    if (tab === 'dashboard') loadDashboard();
    if (tab === 'weekly') loadWeekly();
    if (tab === 'goals') loadGoals();
    if (tab === 'analytics') loadAnalytics();
    if (tab === 'habits') loadHabits();
    if (tab === 'kanban') loadKanban();
  });
});

// ── DASHBOARD ─────────────────────────────────────────────────────────────────
async function loadDashboard() {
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
  const pct = summary.todayTaskTotal > 0
    ? Math.round((summary.todayTaskCompleted / summary.todayTaskTotal) * 100) : 0;
  document.getElementById('dash-task-bar').style.width = pct + '%';
  document.getElementById('dash-balance').textContent = fmtRupee(summary.balance);
  document.getElementById('dash-goals').textContent = goals.filter(g => g.current < g.target).length;

  const recent = document.getElementById('dash-recent-tasks');
  const todayTasks = tasks.slice(0, 5);
  if (todayTasks.length === 0) {
    recent.innerHTML = '<p class="text-gray-400 text-sm">No tasks yet. Head to Tasks to add some.</p>';
  } else {
    recent.innerHTML = todayTasks.map(t => `
      <div class="flex items-center gap-3 py-1.5 border-b border-gray-50 last:border-0">
        <span class="w-4 h-4 rounded-full flex-shrink-0 ${t.completed ? 'bg-indigo-500' : 'border-2 border-gray-300'}"></span>
        <span class="text-sm ${t.completed ? 'line-through text-gray-400' : 'text-gray-700'} flex-1 truncate">${escHtml(t.text)}</span>
        <span class="text-xs px-2 py-0.5 rounded-full font-medium tag-${t.tag}">${t.tag}</span>
      </div>
    `).join('');
  }

  const dashHabits = document.getElementById('dash-habits');
  if (habits.length === 0) {
    dashHabits.innerHTML = '<p class="text-gray-400 text-sm">No habits tracked yet.</p>';
  } else {
    dashHabits.innerHTML = habits.map(h => `
      <span class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium ${h.todayDone ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}">
        ${h.todayDone ? '✓' : '○'} ${escHtml(h.name)}
      </span>
    `).join('');
  }
}

// ── TASKS ─────────────────────────────────────────────────────────────────────
let tasks = [];
let taskFilter = 'all';

function renderTasks() {
  const list = document.getElementById('task-list');
  const empty = document.getElementById('task-empty');
  let filtered = tasks;
  if (taskFilter === 'done') filtered = tasks.filter(t => t.completed);
  else if (taskFilter === 'pending') filtered = tasks.filter(t => !t.completed);
  else if (taskFilter !== 'all') filtered = tasks.filter(t => t.tag === taskFilter);

  if (filtered.length === 0) { list.innerHTML = ''; empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');
  list.innerHTML = filtered.map(t => `
    <div class="task-item card !p-4 flex items-center gap-3 slide-in">
      <button class="task-toggle flex-shrink-0 w-5 h-5 rounded-full border-2 ${t.completed ? 'bg-indigo-500 border-indigo-500' : 'border-gray-300 hover:border-indigo-400'} transition flex items-center justify-center" data-id="${t.id}">
        ${t.completed ? '<svg class="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"/></svg>' : ''}
      </button>
      <span class="flex-1 text-sm ${t.completed ? 'line-through text-gray-400' : 'text-gray-800'}">${escHtml(t.text)}</span>
      <span class="text-xs px-2 py-0.5 rounded-full font-medium tag-${t.tag}">${t.tag}</span>
      <select class="task-day-select text-xs border border-gray-200 rounded-lg px-1.5 py-1 bg-gray-50 text-gray-500" data-id="${t.id}">
        <option value="">No day</option>
        ${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => `<option value="${d}" ${t.week_day === d ? 'selected' : ''}>${d}</option>`).join('')}
      </select>
      <div class="task-actions flex gap-1">
        <button class="task-delete text-gray-300 hover:text-red-400 transition p-1 rounded" data-id="${t.id}">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
        </button>
      </div>
    </div>
  `).join('');
}

async function loadTasks() {
  tasks = await api('GET', '/tasks');
  renderTasks();
}

document.getElementById('task-add-btn').addEventListener('click', async () => {
  const input = document.getElementById('task-input');
  const tag = document.getElementById('task-tag').value;
  const text = input.value.trim();
  if (!text) { input.focus(); return; }
  await api('POST', '/tasks', { text, tag });
  input.value = '';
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
  if (!sel) return;
  await api('PATCH', `/tasks/${sel.dataset.id}/week-day`, { weekDay: sel.value });
});

document.querySelectorAll('.task-filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.task-filter-btn').forEach(b => b.classList.remove('active-filter'));
    btn.classList.add('active-filter');
    taskFilter = btn.dataset.filter;
    renderTasks();
  });
});

// ── POMODORO TIMER ────────────────────────────────────────────────────────────
const FOCUS_SECS = 25 * 60;
const BREAK_SECS = 5 * 60;
let timerMode = 'focus';
let totalSecs = FOCUS_SECS;
let remainingSecs = FOCUS_SECS;
let timerInterval = null;
let timerRunning = false;

function getSessionCount() {
  return parseInt(localStorage.getItem('ff_sessions_' + new Date().toDateString()) || '0', 10);
}
function incrementSessionCount() {
  const key = 'ff_sessions_' + new Date().toDateString();
  const n = getSessionCount() + 1;
  localStorage.setItem(key, String(n));
  return n;
}

function updateTimerDisplay() {
  const m = String(Math.floor(remainingSecs / 60)).padStart(2, '0');
  const s = String(remainingSecs % 60).padStart(2, '0');
  document.getElementById('timer-display').textContent = `${m}:${s}`;
  const progress = 1 - remainingSecs / totalSecs;
  document.getElementById('timer-circle').style.strokeDashoffset = String(283 * progress);
  document.title = timerRunning ? `${m}:${s} – FocusFlow` : 'FocusFlow';
}

function setTimerMode(mode) {
  timerMode = mode;
  stopTimer();
  if (mode === 'focus') {
    totalSecs = remainingSecs = FOCUS_SECS;
    document.getElementById('timer-circle').style.stroke = '#6366f1';
    document.getElementById('timer-mode-label').textContent = 'Focus';
    document.getElementById('mode-focus').className = 'text-sm font-semibold px-5 py-2 rounded-lg bg-indigo-500 text-white transition';
    document.getElementById('mode-break').className = 'text-sm font-semibold px-5 py-2 rounded-lg text-gray-500 transition hover:bg-gray-200';
  } else {
    totalSecs = remainingSecs = BREAK_SECS;
    document.getElementById('timer-circle').style.stroke = '#10b981';
    document.getElementById('timer-mode-label').textContent = 'Break';
    document.getElementById('mode-focus').className = 'text-sm font-semibold px-5 py-2 rounded-lg text-gray-500 transition hover:bg-gray-200';
    document.getElementById('mode-break').className = 'text-sm font-semibold px-5 py-2 rounded-lg bg-emerald-500 text-white transition';
  }
  updateTimerDisplay();
}

function startTimer() {
  if (timerRunning) return;
  timerRunning = true;
  document.getElementById('timer-start').textContent = 'Pause';
  timerInterval = setInterval(() => {
    remainingSecs--;
    updateTimerDisplay();
    if (remainingSecs <= 0) {
      clearInterval(timerInterval);
      timerRunning = false;
      document.getElementById('timer-start').textContent = 'Start';
      if (timerMode === 'focus') {
        const n = incrementSessionCount();
        document.getElementById('session-count').textContent = String(n);
        document.getElementById('dash-sessions').textContent = String(n);
        alert('🎉 Focus session complete! Take a break.');
        setTimerMode('break');
      } else {
        alert('Break over! Ready for another focus session?');
        setTimerMode('focus');
      }
    }
  }, 1000);
}

function pauseTimer() {
  clearInterval(timerInterval);
  timerRunning = false;
  document.getElementById('timer-start').textContent = 'Resume';
}

function stopTimer() {
  clearInterval(timerInterval);
  timerRunning = false;
  document.getElementById('timer-start').textContent = 'Start';
}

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
  if (expenses.length === 0) {
    list.innerHTML = ''; empty.classList.remove('hidden');
  } else {
    empty.classList.add('hidden');
    list.innerHTML = expenses.map(e => `
      <div class="flex items-center gap-3 py-2.5 border-b border-gray-50 last:border-0 group">
        <div class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${e.type === 'income' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-500'}">
          ${e.type === 'income' ? '↑' : '↓'}
        </div>
        <div class="flex-1 min-w-0">
          <p class="text-sm font-medium text-gray-800 truncate">${escHtml(e.label)}</p>
          <p class="text-xs text-gray-400">${formatDate(e.createdAt)}</p>
        </div>
        <span class="font-semibold text-sm ${e.type === 'income' ? 'text-green-600' : 'text-red-500'}">${e.type === 'income' ? '+' : '-'}${fmtRupee(e.amount).replace('-','')}</span>
        <button class="exp-delete text-gray-300 hover:text-red-400 transition opacity-0 group-hover:opacity-100 p-1" data-id="${e.id}">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
      </div>
    `).join('');
  }
  renderExpenseChart(chartData);
}

function renderExpenseChart(data) {
  if (!data) return;
  const ctx = document.getElementById('expense-chart').getContext('2d');
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    days.push(d.toISOString().split('T')[0]);
  }
  const labels = days.map(d => new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric' }));
  const incomes = days.map(day => { const f = data.find(d => d.date === day); return f ? f.income : 0; });
  const expenditures = days.map(day => { const f = data.find(d => d.date === day); return f ? f.expense : 0; });

  if (expenseChart) expenseChart.destroy();
  expenseChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Income', data: incomes, backgroundColor: 'rgba(22,163,74,0.75)', borderRadius: 6 },
        { label: 'Expense', data: expenditures, backgroundColor: 'rgba(239,68,68,0.75)', borderRadius: 6 },
      ],
    },
    options: {
      responsive: true,
      plugins: { legend: { labels: { color: chartTextColor(), font: { family: 'Inter', size: 12 } } } },
      scales: {
        y: { beginAtZero: true, ticks: { callback: v => '₹' + v, color: chartTextColor() }, grid: { color: chartGridColor() } },
        x: { grid: { display: false }, ticks: { color: chartTextColor() } },
      },
    },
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

// ── WEEKLY PLANNER ────────────────────────────────────────────────────────────
async function loadWeekly() {
  const plan = await api('GET', '/weekly');
  const grid = document.getElementById('weekly-grid');
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const today = new Date().toLocaleDateString('en-US', { weekday: 'short' }).slice(0,3);
  const todayMap = { Mon:'Mon',Tue:'Tue',Wed:'Wed',Thu:'Thu',Fri:'Fri',Sat:'Sat',Sun:'Sun' };
  const nowDay = todayMap[today] || '';

  grid.innerHTML = DAYS.map(day => {
    const dayTasks = plan[day] || [];
    const isToday = day === nowDay;
    return `
      <div class="card ${isToday ? 'ring-2 ring-indigo-400' : ''}">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-semibold text-sm ${isToday ? 'text-indigo-600' : 'text-gray-700'}">${day}${isToday ? ' · Today' : ''}</h3>
          <span class="text-xs bg-gray-100 text-gray-500 rounded-full px-2 py-0.5">${dayTasks.length}</span>
        </div>
        <div class="space-y-1.5">
          ${dayTasks.length === 0
            ? '<p class="text-xs text-gray-300">No tasks</p>'
            : dayTasks.map(t => `
              <div class="flex items-center gap-2 text-xs ${t.completed ? 'line-through text-gray-400' : 'text-gray-700'}">
                <span class="w-2 h-2 rounded-full flex-shrink-0 ${t.completed ? 'bg-green-400' : 'bg-indigo-400'}"></span>
                <span class="truncate">${escHtml(t.text)}</span>
                <span class="ml-auto tag-${t.tag} text-xs px-1.5 py-0.5 rounded-full flex-shrink-0">${t.tag}</span>
              </div>
            `).join('')}
        </div>
      </div>
    `;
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
    const pct = g.target > 0 ? Math.min(100, Math.round((g.current / g.target) * 100)) : 0;
    const done = pct >= 100;
    const daysLeft = g.deadline
      ? Math.ceil((new Date(g.deadline) - new Date()) / 86400000)
      : null;
    return `
      <div class="card slide-in">
        <div class="flex items-start justify-between gap-3 mb-3">
          <div class="flex-1 min-w-0">
            <h3 class="font-semibold text-gray-800 truncate">${escHtml(g.title)}</h3>
            <p class="text-xs text-gray-400 mt-0.5">
              ${g.current} / ${g.target} ${escHtml(g.unit)}
              ${daysLeft !== null ? `· ${daysLeft > 0 ? daysLeft + ' days left' : daysLeft === 0 ? 'Due today' : 'Overdue'}` : ''}
            </p>
          </div>
          <div class="flex items-center gap-2 flex-shrink-0">
            <span class="text-lg font-bold ${done ? 'text-green-500' : 'text-indigo-600'}">${pct}%</span>
            <button class="goal-delete text-gray-300 hover:text-red-400 transition" data-id="${g.id}">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>
        </div>
        <div class="w-full h-3 bg-gray-100 rounded-full mb-3">
          <div class="h-3 rounded-full transition-all duration-700 ${done ? 'bg-green-500' : 'bg-indigo-500'}" style="width:${pct}%"></div>
        </div>
        <div class="flex items-center gap-2">
          <input type="number" class="goal-progress-input flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-sm bg-gray-50" placeholder="Update progress" min="0" max="${g.target}" data-id="${g.id}" value="${g.current}" />
          <button class="goal-update-btn btn-primary px-4 py-1.5 rounded-lg text-xs font-semibold" data-id="${g.id}">Update</button>
        </div>
      </div>
    `;
  }).join('');
}

document.getElementById('goal-add-btn').addEventListener('click', async () => {
  const title = document.getElementById('goal-title').value.trim();
  const target = parseFloat(document.getElementById('goal-target').value);
  const unit = document.getElementById('goal-unit').value.trim();
  const deadline = document.getElementById('goal-deadline').value;
  if (!title || isNaN(target) || target <= 0) { alert('Please enter a title and valid target.'); return; }
  await api('POST', '/goals', { title, target, unit, deadline: deadline || null });
  document.getElementById('goal-title').value = '';
  document.getElementById('goal-target').value = '';
  document.getElementById('goal-unit').value = '';
  document.getElementById('goal-deadline').value = '';
  await loadGoals();
});

document.getElementById('goal-list').addEventListener('click', async e => {
  const del = e.target.closest('.goal-delete');
  const upd = e.target.closest('.goal-update-btn');
  if (del) {
    await api('DELETE', `/goals/${del.dataset.id}`);
    await loadGoals();
  } else if (upd) {
    const input = document.querySelector(`.goal-progress-input[data-id="${upd.dataset.id}"]`);
    const val = parseFloat(input.value);
    if (isNaN(val)) return;
    await api('PATCH', `/goals/${upd.dataset.id}`, { current: val });
    await loadGoals();
  }
});

// ── ANALYTICS ─────────────────────────────────────────────────────────────────
let chartTasksDaily = null;
let chartTasksTag = null;
let chartExpenses30 = null;

async function loadAnalytics() {
  const [byDay, byTag, byExpense] = await Promise.all([
    api('GET', '/analytics/tasks-by-day'),
    api('GET', '/analytics/tasks-by-tag'),
    api('GET', '/analytics/expenses-30days'),
  ]);

  // Tasks last 7 days
  const days7 = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    days7.push(d.toISOString().split('T')[0]);
  }
  const dayLabels = days7.map(d => new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric' }));
  const totalArr = days7.map(d => { const r = byDay.find(x => x.day === d); return r ? r.total : 0; });
  const doneArr = days7.map(d => { const r = byDay.find(x => x.day === d); return r ? r.done : 0; });

  const ctx1 = document.getElementById('chart-tasks-daily').getContext('2d');
  if (chartTasksDaily) chartTasksDaily.destroy();
  chartTasksDaily = new Chart(ctx1, {
    type: 'bar',
    data: {
      labels: dayLabels,
      datasets: [
        { label: 'Total', data: totalArr, backgroundColor: 'rgba(99,102,241,0.25)', borderRadius: 5 },
        { label: 'Done', data: doneArr, backgroundColor: 'rgba(99,102,241,0.8)', borderRadius: 5 },
      ],
    },
    options: {
      responsive: true,
      plugins: { legend: { labels: { color: chartTextColor(), font: { size: 11 } } } },
      scales: {
        y: { beginAtZero: true, ticks: { stepSize: 1, color: chartTextColor() }, grid: { color: chartGridColor() } },
        x: { grid: { display: false }, ticks: { color: chartTextColor() } },
      },
    },
  });

  // Tasks by tag pie
  const ctx2 = document.getElementById('chart-tasks-tag').getContext('2d');
  if (chartTasksTag) chartTasksTag.destroy();
  const tagLabels = byTag.map(t => `${t.tag} (${t.done}/${t.total})`);
  const tagData = byTag.map(t => t.total > 0 ? Math.round((t.done / t.total) * 100) : 0);
  chartTasksTag = new Chart(ctx2, {
    type: 'doughnut',
    data: {
      labels: tagLabels,
      datasets: [{
        data: tagData.length ? tagData : [1],
        backgroundColor: ['rgba(99,102,241,0.8)', 'rgba(245,158,11,0.8)', 'rgba(16,185,129,0.8)', 'rgba(200,200,200,0.4)'],
        borderWidth: 0,
      }],
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: 'bottom', labels: { color: chartTextColor(), font: { size: 11 } } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${ctx.raw}% done` } },
      },
    },
  });

  // Expenses 30 days line
  const days30 = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    days30.push(d.toISOString().split('T')[0]);
  }
  const exp30Labels = days30.map(d => new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric' }));
  const incArr = days30.map(d => { const r = byExpense.find(x => x.day === d); return r ? r.income : 0; });
  const expArr = days30.map(d => { const r = byExpense.find(x => x.day === d); return r ? r.expense : 0; });

  const ctx3 = document.getElementById('chart-expenses-30').getContext('2d');
  if (chartExpenses30) chartExpenses30.destroy();
  chartExpenses30 = new Chart(ctx3, {
    type: 'line',
    data: {
      labels: exp30Labels,
      datasets: [
        { label: 'Income', data: incArr, borderColor: '#16a34a', backgroundColor: 'rgba(22,163,74,0.08)', tension: 0.4, pointRadius: 3, fill: true },
        { label: 'Expense', data: expArr, borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,0.08)', tension: 0.4, pointRadius: 3, fill: true },
      ],
    },
    options: {
      responsive: true,
      plugins: { legend: { labels: { color: chartTextColor(), font: { size: 11 } } } },
      scales: {
        y: { beginAtZero: true, ticks: { callback: v => '₹' + v, color: chartTextColor() }, grid: { color: chartGridColor() } },
        x: { grid: { display: false }, ticks: { color: chartTextColor(), maxTicksLimit: 8 } },
      },
    },
  });
}

function renderChartColors() {
  if (activeTab === 'expenses') loadExpenses();
  if (activeTab === 'analytics') loadAnalytics();
}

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
        <button class="habit-toggle w-8 h-8 rounded-full flex-shrink-0 border-2 flex items-center justify-center transition
          ${h.todayDone ? 'bg-green-500 border-green-500 text-white' : 'border-gray-300 hover:border-green-400'}"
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
    </div>
  `).join('');

  // Load heatmaps
  for (const h of habits) {
    const logs = await api('GET', `/habits/${h.id}/logs`);
    renderHeatmap(h.id, logs);
  }
}

function renderHeatmap(habitId, logs) {
  const el = document.getElementById(`heatmap-${habitId}`);
  if (!el) return;
  el.innerHTML = logs.map(({ date, done }) => {
    const label = new Date(date).toLocaleDateString([], { month: 'short', day: 'numeric' });
    return `<div class="heatmap-cell ${done ? 'bg-green-500' : 'bg-gray-100'} cursor-default" title="${label}: ${done ? 'Done' : 'Missed'}"></div>`;
  }).join('');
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
    const id = toggle.dataset.id;
    const done = toggle.dataset.done === 'true';
    if (done) {
      await api('DELETE', `/habits/${id}/log`);
    } else {
      await api('POST', `/habits/${id}/log`);
    }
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
  const cols = ['Idea', 'In Progress', 'Launched'];
  cols.forEach(col => {
    const colCards = cards.filter(c => c.column === col);
    const container = document.getElementById(`kanban-cards-${col}`);
    const count = document.getElementById(`kanban-count-${col}`);
    count.textContent = colCards.length;
    container.innerHTML = colCards.map(c => `
      <div class="kanban-card card !p-3 slide-in cursor-grab select-none"
        draggable="true" data-id="${c.id}" data-col="${c.column}">
        <div class="flex items-start justify-between gap-2">
          <p class="text-sm font-medium text-gray-800 flex-1">${escHtml(c.title)}</p>
          <button class="kanban-delete text-gray-300 hover:text-red-400 transition flex-shrink-0" data-id="${c.id}">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        ${c.notes ? `<p class="text-xs text-gray-400 mt-1.5 line-clamp-2">${escHtml(c.notes)}</p>` : ''}
        <div class="flex gap-1 mt-2 flex-wrap">
          ${cols.filter(cc => cc !== col).map(cc =>
            `<button class="kanban-move text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 hover:bg-indigo-100 hover:text-indigo-600 transition" data-id="${c.id}" data-to="${cc}">→ ${cc}</button>`
          ).join('')}
        </div>
      </div>
    `).join('');
  });

  setupKanbanDrag();
}

function setupKanbanDrag() {
  document.querySelectorAll('.kanban-card').forEach(card => {
    card.addEventListener('dragstart', e => {
      dragCardId = card.dataset.id;
      card.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
      dragCardId = null;
      document.querySelectorAll('.kanban-col').forEach(c => c.classList.remove('drag-over'));
    });
  });

  document.querySelectorAll('.kanban-col').forEach(col => {
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('drag-over'); });
    col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
    col.addEventListener('drop', async e => {
      e.preventDefault();
      col.classList.remove('drag-over');
      if (!dragCardId) return;
      const newCol = col.dataset.col;
      await api('PATCH', `/kanban/${dragCardId}`, { column: newCol });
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
    if (del) {
      await api('DELETE', `/kanban/${del.dataset.id}`);
      await loadKanban();
    } else if (move) {
      await api('PATCH', `/kanban/${move.dataset.id}`, { column: move.dataset.to });
      await loadKanban();
    }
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
    <div class="idea-item card !p-4 flex gap-3 items-start slide-in">
      <div class="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center flex-shrink-0 mt-0.5">
        <svg class="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/></svg>
      </div>
      <div class="flex-1 min-w-0">
        <p class="text-sm text-gray-800 whitespace-pre-wrap">${escHtml(idea.text)}</p>
        <p class="text-xs text-gray-400 mt-1.5">${timeAgo(idea.createdAt)}</p>
      </div>
      <button class="idea-del text-gray-200 hover:text-red-400 transition p-1 flex-shrink-0" data-id="${idea.id}">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
      </button>
    </div>
  `).join('');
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

// ── AI COACH ─────────────────────────────────────────────────────────────────
const aiFab = document.getElementById('ai-fab');
const aiPanel = document.getElementById('ai-panel');
const aiClose = document.getElementById('ai-close');
const chatInput = document.getElementById('chat-input');
const chatSend = document.getElementById('chat-send');
const chatMessages = document.getElementById('chat-messages');
let aiPanelOpen = false;

function toggleAiPanel() {
  aiPanelOpen = !aiPanelOpen;
  aiPanel.classList.toggle('hidden', !aiPanelOpen);
  if (aiPanelOpen) chatInput.focus();
}

aiFab.addEventListener('click', toggleAiPanel);
aiClose.addEventListener('click', toggleAiPanel);

async function sendChatMessage() {
  const msg = chatInput.value.trim();
  if (!msg) return;
  chatInput.value = '';

  const userDiv = document.createElement('div');
  userDiv.className = 'chat-msg-user';
  userDiv.textContent = msg;
  chatMessages.appendChild(userDiv);

  const loadingDiv = document.createElement('div');
  loadingDiv.className = 'chat-msg-ai';
  loadingDiv.textContent = '…';
  chatMessages.appendChild(loadingDiv);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  try {
    const data = await api('POST', '/ai/chat', {
      message: msg,
      context: { sessions: getSessionCount() }
    });
    loadingDiv.textContent = data.reply;
  } catch (err) {
    loadingDiv.textContent = '⚠️ Could not reach AI. Check your API key.';
  }
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

chatSend.addEventListener('click', sendChatMessage);
chatInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') sendChatMessage();
});

// ── Init ──────────────────────────────────────────────────────────────────────
async function init() {
  await Promise.all([
    loadDashboard(),
    loadTasks(),
    loadExpenses(),
    loadIdeas(),
    loadKanban(),
  ]);
}

init().catch(console.error);
