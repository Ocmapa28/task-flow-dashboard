// ── Helpers ──────────────────────────────────────────────────────────────────
const API = '/api';

async function api(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${API}${path}`, opts);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

function fmt$(n) {
  return (n < 0 ? '-$' : '$') + Math.abs(n).toFixed(2);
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

// ── Date header ───────────────────────────────────────────────────────────────
document.getElementById('current-date').textContent = new Date().toLocaleDateString([], {
  weekday: 'long', month: 'long', day: 'numeric'
});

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
    if (tab === 'expenses') renderChart();
    if (tab === 'dashboard') loadDashboard();
  });
});

// ── DASHBOARD ─────────────────────────────────────────────────────────────────
async function loadDashboard() {
  const [summary, tasks] = await Promise.all([
    api('GET', '/dashboard/summary'),
    api('GET', '/tasks'),
  ]);

  const sessions = getSessionCount();
  document.getElementById('dash-sessions').textContent = sessions;
  document.getElementById('dash-task-completed').textContent = summary.todayTaskCompleted;
  document.getElementById('dash-task-total').textContent = summary.todayTaskTotal;
  const pct = summary.todayTaskTotal > 0
    ? Math.round((summary.todayTaskCompleted / summary.todayTaskTotal) * 100) : 0;
  document.getElementById('dash-task-bar').style.width = pct + '%';
  document.getElementById('dash-balance').textContent = fmt$(summary.balance);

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
}

// ── TASKS ─────────────────────────────────────────────────────────────────────
let tasks = [];
let taskFilter = 'all';

function escHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function renderTasks() {
  const list = document.getElementById('task-list');
  const empty = document.getElementById('task-empty');
  let filtered = tasks;
  if (taskFilter === 'done') filtered = tasks.filter(t => t.completed);
  else if (taskFilter === 'pending') filtered = tasks.filter(t => !t.completed);
  else if (taskFilter !== 'all') filtered = tasks.filter(t => t.tag === taskFilter);

  if (filtered.length === 0) {
    list.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');
  list.innerHTML = filtered.map(t => `
    <div class="task-item card !p-3 flex items-center gap-3 slide-in">
      <button class="task-toggle flex-shrink-0 w-5 h-5 rounded-full border-2 ${t.completed ? 'bg-indigo-500 border-indigo-500' : 'border-gray-300 hover:border-indigo-400'} transition flex items-center justify-center" data-id="${t.id}">
        ${t.completed ? '<svg class="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"/></svg>' : ''}
      </button>
      <span class="flex-1 text-sm ${t.completed ? 'line-through text-gray-400' : 'text-gray-800'}">${escHtml(t.text)}</span>
      <span class="text-xs px-2 py-0.5 rounded-full font-medium tag-${t.tag}">${t.tag}</span>
      <div class="task-actions flex gap-1">
        <button class="task-delete text-gray-300 hover:text-red-400 transition p-1 rounded" data-id="${t.id}" title="Delete">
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
    const id = Number(del.dataset.id);
    await api('DELETE', `/tasks/${id}`);
    await loadTasks();
  }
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
  const key = 'ff_sessions_' + new Date().toDateString();
  return parseInt(localStorage.getItem(key) || '0', 10);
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
  const circumference = 283;
  document.getElementById('timer-circle').style.strokeDashoffset = String(circumference * progress);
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

document.getElementById('timer-start').addEventListener('click', () => {
  if (timerRunning) pauseTimer(); else startTimer();
});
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

  document.getElementById('exp-balance').textContent = fmt$(balance.balance);
  document.getElementById('exp-balance').className = `text-xl font-bold ${balance.balance >= 0 ? 'text-gray-900' : 'text-red-600'}`;
  document.getElementById('exp-income').textContent = fmt$(balance.totalIncome);
  document.getElementById('exp-expense').textContent = fmt$(balance.totalExpense);

  const list = document.getElementById('expense-list');
  const empty = document.getElementById('expense-empty');
  if (expenses.length === 0) {
    list.innerHTML = '';
    empty.classList.remove('hidden');
  } else {
    empty.classList.add('hidden');
    list.innerHTML = expenses.map(e => `
      <div class="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0 group">
        <div class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${e.type === 'income' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-500'}">
          ${e.type === 'income' ? '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" transform="rotate(180 12 12)"/></svg>' : '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 12H4"/></svg>'}
        </div>
        <div class="flex-1 min-w-0">
          <p class="text-sm font-medium text-gray-800 truncate">${escHtml(e.label)}</p>
          <p class="text-xs text-gray-400">${formatDate(e.createdAt)}</p>
        </div>
        <span class="font-semibold text-sm ${e.type === 'income' ? 'text-green-600' : 'text-red-500'}">${e.type === 'income' ? '+' : '-'}${fmt$(e.amount).replace('-','')}</span>
        <button class="exp-delete text-gray-200 hover:text-red-400 transition opacity-0 group-hover:opacity-100 p-1" data-id="${e.id}">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
      </div>
    `).join('');
  }

  renderChart(chartData);
}

function renderChart(data) {
  if (!data) return;
  const ctx = document.getElementById('expense-chart').getContext('2d');
  const labels = [];
  const incomes = [];
  const expenditures = [];

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().split('T')[0]);
  }
  days.forEach(day => {
    const found = data.find(d => d.date === day);
    labels.push(new Date(day).toLocaleDateString([], { month: 'short', day: 'numeric' }));
    incomes.push(found ? found.income : 0);
    expenditures.push(found ? found.expense : 0);
  });

  if (expenseChart) expenseChart.destroy();
  expenseChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Income', data: incomes, backgroundColor: 'rgba(22,163,74,0.7)', borderRadius: 6 },
        { label: 'Expense', data: expenditures, backgroundColor: 'rgba(239,68,68,0.7)', borderRadius: 6 },
      ],
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'top', labels: { font: { family: 'Inter', size: 12 } } } },
      scales: {
        y: { beginAtZero: true, ticks: { callback: v => '$' + v } },
        x: { grid: { display: false } },
      },
    },
  });
}

document.getElementById('exp-add-btn').addEventListener('click', async () => {
  const label = document.getElementById('exp-label').value.trim();
  const amount = parseFloat(document.getElementById('exp-amount').value);
  const type = document.getElementById('exp-type').value;
  if (!label || isNaN(amount) || amount <= 0) {
    alert('Please enter a label and a valid amount.');
    return;
  }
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

// ── IDEAS ─────────────────────────────────────────────────────────────────────
async function loadIdeas() {
  const ideas = await api('GET', '/ideas');
  const list = document.getElementById('idea-list');
  const empty = document.getElementById('idea-empty');

  if (ideas.length === 0) {
    list.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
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
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    document.getElementById('idea-add-btn').click();
  }
});

document.getElementById('idea-list').addEventListener('click', async e => {
  const btn = e.target.closest('.idea-del');
  if (!btn) return;
  await api('DELETE', `/ideas/${btn.dataset.id}`);
  await loadIdeas();
});

// ── Init ──────────────────────────────────────────────────────────────────────
async function init() {
  await Promise.all([
    loadDashboard(),
    loadTasks(),
    loadExpenses(),
    loadIdeas(),
  ]);
}

init().catch(console.error);
