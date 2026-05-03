export const translations = {
  en: {
    'nav.dashboard': 'Dashboard', 'nav.tasks': 'Tasks', 'nav.timer': 'Timer',
    'nav.expenses': 'Expenses', 'nav.weekly': 'Weekly', 'nav.goals': 'Goals',
    'nav.analytics': 'Analytics', 'nav.habits': 'Habits', 'nav.kanban': 'Kanban',
    'nav.ideas': 'Ideas', 'nav.journal': 'Journal', 'nav.team': 'Team',
    'nav.pricing': 'Pricing', 'nav.profile': 'Profile', 'nav.signout': 'Sign Out',
    'dash.title': "Today's Overview", 'dash.tasks': 'Tasks Today', 'dash.sessions': 'Focus Sessions',
    'dash.balance': "Today's Balance", 'dash.goals': 'Active Goals',
    'tasks.title': 'Task Manager', 'timer.title': 'Pomodoro Timer',
    'expenses.title': 'Expense Tracker', 'weekly.title': 'Weekly Planner',
    'goals.title': 'Goal Tracker', 'analytics.title': 'Analytics',
    'habits.title': 'Habit Tracker', 'kanban.title': 'Business Kanban',
    'ideas.title': 'Idea Vault', 'journal.title': 'Daily Journal',
    'team.title': 'My Team', 'pricing.title': 'Choose Your Plan',
    'profile.title': 'Profile',
    'btn.add': 'Add', 'btn.save': 'Save', 'btn.upgrade': 'Upgrade to Pro',
    'landing.badge': 'v5.0 — Pro Plans, Teams & More',
    'landing.title1': 'Stay Focused.', 'landing.title2': 'Track Everything.',
    'landing.sub': 'The all-in-one productivity app for student-entrepreneurs. Tasks, finance, habits, AI coaching — all in one beautiful place.',
    'landing.start': '🚀 Start Free', 'landing.signin': 'Sign In →',
  },
  hi: {
    'nav.dashboard': 'डैशबोर्ड', 'nav.tasks': 'कार्य', 'nav.timer': 'टाइमर',
    'nav.expenses': 'खर्च', 'nav.weekly': 'साप्ताहिक', 'nav.goals': 'लक्ष्य',
    'nav.analytics': 'विश्लेषण', 'nav.habits': 'आदतें', 'nav.kanban': 'कानबान',
    'nav.ideas': 'विचार', 'nav.journal': 'डायरी', 'nav.team': 'टीम',
    'nav.pricing': 'मूल्य', 'nav.profile': 'प्रोफ़ाइल', 'nav.signout': 'साइन आउट',
    'dash.title': 'आज का सारांश', 'dash.tasks': 'आज के कार्य', 'dash.sessions': 'फ़ोकस सत्र',
    'dash.balance': 'आज का बैलेंस', 'dash.goals': 'सक्रिय लक्ष्य',
    'tasks.title': 'कार्य प्रबंधक', 'timer.title': 'पोमोडोरो टाइमर',
    'expenses.title': 'खर्च ट्रैकर', 'weekly.title': 'साप्ताहिक योजना',
    'goals.title': 'लक्ष्य ट्रैकर', 'analytics.title': 'विश्लेषण',
    'habits.title': 'आदत ट्रैकर', 'kanban.title': 'बिज़नेस कानबान',
    'ideas.title': 'विचार वॉल्ट', 'journal.title': 'दैनिक डायरी',
    'team.title': 'मेरी टीम', 'pricing.title': 'अपना प्लान चुनें',
    'profile.title': 'प्रोफ़ाइल',
    'btn.add': 'जोड़ें', 'btn.save': 'सहेजें', 'btn.upgrade': 'प्रो में अपग्रेड करें',
    'landing.badge': 'v5.0 — प्रो प्लान, टीम और बहुत कुछ',
    'landing.title1': 'केंद्रित रहें।', 'landing.title2': 'सब कुछ ट्रैक करें।',
    'landing.sub': 'छात्र-उद्यमियों के लिए सर्वश्रेष्ठ प्रोडक्टिविटी ऐप। कार्य, वित्त, आदतें, AI कोचिंग — सब एक जगह।',
    'landing.start': '🚀 मुफ़्त शुरू करें', 'landing.signin': 'साइन इन →',
  },
};

export let currentLang = localStorage.getItem('ff_lang') || 'en';

export function t(key) {
  return translations[currentLang]?.[key] ?? translations.en[key] ?? key;
}

export function setLang(lang) {
  currentLang = lang;
  localStorage.setItem('ff_lang', lang);
  applyTranslations();
}

export function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    const val = t(key);
    if (val) el.textContent = val;
  });
}
