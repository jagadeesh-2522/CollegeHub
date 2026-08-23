/* =============================================
   CAMPUS COLLAB HUB — APP LOGIC v3
   + Notifications  + Bookmarks  + Analytics
   + Status Lifecycle  + Activity Feed
   + Advanced Filters  + Recommendation Engine
   ============================================= */

// ===== STORAGE HELPERS =====
const getUsers       = () => JSON.parse(localStorage.getItem('cch_users')    || '[]');
const saveUsers      = u  => localStorage.setItem('cch_users',    JSON.stringify(u));
const getProjects    = () => JSON.parse(localStorage.getItem('cch_projects') || '[]');
const saveProjects   = p  => localStorage.setItem('cch_projects', JSON.stringify(p));
const getRequests    = () => JSON.parse(localStorage.getItem('cch_requests') || '[]');
const saveRequests   = r  => localStorage.setItem('cch_requests', JSON.stringify(r));
const getCurrentUser = () => JSON.parse(localStorage.getItem('cch_current')  || 'null');
const saveCurrentUser= u  => localStorage.setItem('cch_current',  JSON.stringify(u));

// NEW storage helpers
const getNotifs      = () => JSON.parse(localStorage.getItem('cch_notifs')   || '[]');
const saveNotifs     = n  => localStorage.setItem('cch_notifs',   JSON.stringify(n));
const getSaved       = () => JSON.parse(localStorage.getItem('cch_saved')    || '[]');
const saveSaved      = s  => localStorage.setItem('cch_saved',    JSON.stringify(s));
const getAnalytics   = () => JSON.parse(localStorage.getItem('cch_analytics')|| '{}');
const saveAnalytics  = a  => localStorage.setItem('cch_analytics', JSON.stringify(a));
const getActivity    = () => JSON.parse(localStorage.getItem('cch_activity') || '[]');
const saveActivity   = a  => localStorage.setItem('cch_activity',  JSON.stringify(a));

// ===== UTILS =====
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const AVATAR_COLORS = ['#2563eb','#7c3aed','#db2777','#ea580c','#16a34a','#0891b2','#be123c','#0284c7'];
const avatarColor = name => {
  let n = 0; for (const c of (name||'?')) n += c.charCodeAt(0);
  return AVATAR_COLORS[n % AVATAR_COLORS.length];
};
const initials = name => {
  if (!name) return '?';
  return name.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
};
const timeAgo = ts => {
  const d = Date.now() - new Date(ts).getTime();
  if (d < 60000)    return 'just now';
  if (d < 3600000)  return Math.floor(d/60000)   + 'm ago';
  if (d < 86400000) return Math.floor(d/3600000)  + 'h ago';
  return Math.floor(d/86400000) + 'd ago';
};
function escHtml(str) {
  if (!str) return '';
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
            .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function toast(msg, type='info') {
  const el = document.getElementById('toast');
  el.className = `toast show ${type}`;
  const icon = type==='success'?'fa-circle-check':type==='error'?'fa-circle-xmark':'fa-circle-info';
  el.innerHTML = `<i class="fa-solid ${icon}"></i> ${msg}`;
  clearTimeout(window._toastT);
  window._toastT = setTimeout(() => { el.className = 'toast'; }, 3200);
}

// ===== DARK MODE =====
function initTheme() { applyTheme(localStorage.getItem('cch_theme') || 'light'); }
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('cch_theme', theme);
  const cls = theme === 'dark' ? 'fa-sun' : 'fa-moon';
  ['dark-icon','dark-icon-mobile'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.className = `fa-solid ${cls}`;
  });
}
function toggleDark() {
  const cur = document.documentElement.getAttribute('data-theme') || 'light';
  applyTheme(cur === 'dark' ? 'light' : 'dark');
  toast(cur === 'dark' ? '☀️ Light mode on' : '🌙 Dark mode on', 'info');
}

// ===== PAGE NAV =====
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(`page-${name}`).classList.add('active');
  document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
  const navMap = {feed:'nav-home',create:'nav-create',saved:'nav-saved',profile:'nav-profile',dashboard:'nav-dashboard'};
  if (navMap[name]) document.getElementById(navMap[name])?.classList.add('active');
  document.getElementById('nav-links-menu')?.classList.remove('open');
  closeNotifPanel();
  if (name === 'feed')      renderFeed();
  if (name === 'profile')   renderProfile();
  if (name === 'dashboard') renderDashboard();
  if (name === 'saved')     renderSaved();
  window.scrollTo(0,0);
}
function toggleMenu() {
  document.getElementById('nav-links-menu')?.classList.toggle('open');
}

// ===== NOTIFICATION SYSTEM =====
function pushNotif(userId, type, text, projectId = null) {
  const notifs = getNotifs();
  notifs.unshift({ id: uid(), userId, type, text, projectId, read: false, ts: new Date().toISOString() });
  // keep last 50
  if (notifs.length > 50) notifs.length = 50;
  saveNotifs(notifs);
  refreshNotifBadge();
}

function refreshNotifBadge() {
  const user = getCurrentUser();
  if (!user) return;
  const unread = getNotifs().filter(n => n.userId === user.id && !n.read).length;
  ['notif-badge','notif-badge-mobile'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (unread > 0) { el.style.display = 'flex'; el.textContent = unread > 9 ? '9+' : unread; }
    else { el.style.display = 'none'; }
  });
}

function toggleNotifPanel() {
  const panel    = document.getElementById('notif-panel');
  const backdrop = document.getElementById('notif-backdrop');
  const isOpen   = panel.classList.contains('open');
  if (isOpen) { closeNotifPanel(); }
  else {
    renderNotifPanel();
    panel.classList.add('open');
    backdrop.classList.add('open');
  }
}
function closeNotifPanel() {
  document.getElementById('notif-panel')?.classList.remove('open');
  document.getElementById('notif-backdrop')?.classList.remove('open');
}

function renderNotifPanel() {
  const user   = getCurrentUser(); if (!user) return;
  const notifs = getNotifs().filter(n => n.userId === user.id);
  const list   = document.getElementById('notif-list');
  if (notifs.length === 0) {
    list.innerHTML = '<div class="notif-empty"><i class="fa-solid fa-bell-slash" style="display:block;font-size:1.5rem;margin-bottom:8px;color:var(--text-4)"></i>No notifications yet</div>';
    return;
  }
  const iconMap = { join:'fa-user-plus', accept:'fa-check', reject:'fa-xmark', match:'fa-wand-magic-sparkles' };
  list.innerHTML = notifs.map(n => `
    <div class="notif-item ${n.read?'':'unread'}" onclick="readNotif('${n.id}', '${n.projectId||''}')">
      <div class="notif-item-icon ${n.type}">
        <i class="fa-solid ${iconMap[n.type]||'fa-bell'}"></i>
      </div>
      <div class="notif-item-body">
        <div class="notif-item-text">${n.text}</div>
        <div class="notif-item-time">${timeAgo(n.ts)}</div>
      </div>
      ${!n.read ? '<div class="notif-unread-dot"></div>' : ''}
    </div>`).join('');
}

function readNotif(id, projectId) {
  const notifs = getNotifs();
  const idx = notifs.findIndex(n => n.id === id);
  if (idx !== -1) { notifs[idx].read = true; saveNotifs(notifs); }
  refreshNotifBadge();
  renderNotifPanel();
  if (projectId) { closeNotifPanel(); openModal(projectId); }
}

function markAllRead() {
  const user   = getCurrentUser(); if (!user) return;
  const notifs = getNotifs().map(n => n.userId === user.id ? {...n, read: true} : n);
  saveNotifs(notifs);
  refreshNotifBadge();
  renderNotifPanel();
}

// ===== ANALYTICS =====
function trackView(projectId) {
  const a = getAnalytics();
  if (!a[projectId]) a[projectId] = { views: 0, requests: 0, accepted: 0 };
  a[projectId].views++;
  saveAnalytics(a);
}
function trackRequest(projectId) {
  const a = getAnalytics();
  if (!a[projectId]) a[projectId] = { views: 0, requests: 0, accepted: 0 };
  a[projectId].requests++;
  saveAnalytics(a);
}
function trackAccepted(projectId) {
  const a = getAnalytics();
  if (!a[projectId]) a[projectId] = { views: 0, requests: 0, accepted: 0 };
  a[projectId].accepted++;
  saveAnalytics(a);
}
function getProjectAnalytics(projectId) {
  const a = getAnalytics();
  return a[projectId] || { views: 0, requests: 0, accepted: 0 };
}

// ===== ACTIVITY LOG =====
function logActivity(type, text, projectId) {
  const logs = getActivity();
  logs.unshift({ id: uid(), type, text, projectId, ts: new Date().toISOString() });
  if (logs.length > 100) logs.length = 100;
  saveActivity(logs);
}

// ===== BOOKMARKS =====
function isBookmarked(projectId) {
  const user = getCurrentUser(); if (!user) return false;
  return getSaved().some(s => s.userId === user.id && s.projectId === projectId);
}
function toggleBookmark(e, projectId) {
  e.stopPropagation();
  const user = getCurrentUser(); if (!user) { toast('Login to save projects.', 'error'); return; }
  let saved = getSaved();
  const idx = saved.findIndex(s => s.userId === user.id && s.projectId === projectId);
  if (idx !== -1) {
    saved.splice(idx, 1);
    saveSaved(saved);
    toast('Removed from saved.', 'info');
  } else {
    saved.push({ userId: user.id, projectId, savedAt: new Date().toISOString() });
    saveSaved(saved);
    toast('Project saved! 🔖', 'success');
  }
  // re-render wherever we are
  const activePage = document.querySelector('.page.active')?.id;
  if (activePage === 'page-feed')  renderFeed();
  if (activePage === 'page-saved') renderSaved();
}

function renderSaved() {
  const user = getCurrentUser(); if (!user) return;
  const saved    = getSaved().filter(s => s.userId === user.id);
  const projects = getProjects();
  const requests = getRequests();
  const grid  = document.getElementById('saved-grid');
  const empty = document.getElementById('saved-empty');
  const savedProjects = saved.map(s => projects.find(p => p.id === s.projectId)).filter(Boolean);
  if (savedProjects.length === 0) {
    grid.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  grid.innerHTML = savedProjects.map(p => buildCard(p, user, requests, null)).join('');
}

// ===== AUTH =====
function switchAuthTab(tab, btn) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('login-form').style.display  = tab==='login'  ? 'flex' : 'none';
  document.getElementById('signup-form').style.display = tab==='signup' ? 'flex' : 'none';
  document.getElementById('login-error').textContent  = '';
  document.getElementById('signup-error').textContent = '';
}
function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const pw    = document.getElementById('login-password').value;
  const user  = getUsers().find(u => u.email.toLowerCase()===email.toLowerCase() && u.password===pw);
  if (!user) { document.getElementById('login-error').textContent = 'Invalid email or password.'; return; }
  saveCurrentUser(user);
  afterLogin(user);
}
function handleSignup(e) {
  e.preventDefault();
  const name   = document.getElementById('signup-name').value.trim();
  const email  = document.getElementById('signup-email').value.trim();
  const branch = document.getElementById('signup-branch').value.trim();
  const year   = document.getElementById('signup-year').value;
  const skills = document.getElementById('signup-skills').value.trim();
  const pw     = document.getElementById('signup-password').value;
  const users  = getUsers();
  if (users.find(u => u.email.toLowerCase()===email.toLowerCase())) {
    document.getElementById('signup-error').textContent = 'Email already registered.'; return;
  }
  const user = { id: uid(), name, email, branch, year, skills, password: pw };
  users.push(user);
  saveUsers(users);
  saveCurrentUser(user);
  afterLogin(user);
  toast(`Welcome aboard, ${name}! 🎉`, 'success');
}
function afterLogin(user) {
  document.getElementById('navbar').style.display = 'flex';
  refreshNotifBadge();
  showPage('feed');
}
function logout() {
  localStorage.removeItem('cch_current');
  document.getElementById('navbar').style.display = 'none';
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-login').classList.add('active');
  document.getElementById('login-email').value    = '';
  document.getElementById('login-password').value = '';
  document.getElementById('login-error').textContent = '';
  toast('Logged out.', 'info');
}

// ===== CREATE PROJECT =====
let currentRoles = [];
function addRole() {
  const sel    = document.getElementById('role-select').value;
  const custom = document.getElementById('role-custom').value.trim();
  const role   = custom || sel;
  if (!role) { toast('Pick or type a role first.', 'error'); return; }
  if (currentRoles.includes(role)) { toast('Role already added.', 'error'); return; }
  currentRoles.push(role);
  document.getElementById('role-select').value = '';
  document.getElementById('role-custom').value = '';
  renderRoleChips();
}
function removeRole(role) {
  currentRoles = currentRoles.filter(r => r !== role);
  renderRoleChips();
}
function renderRoleChips() {
  document.getElementById('roles-chips').innerHTML = currentRoles.map(r =>
    `<span class="role-chip">${escHtml(r)}
       <button onclick="removeRole('${escHtml(r)}')" type="button"><i class="fa-solid fa-xmark"></i></button>
     </span>`
  ).join('');
  document.getElementById('proj-roles').value = currentRoles.join(',');
}
function handleCreateProject(e) {
  e.preventDefault();
  const user = getCurrentUser();
  if (!user) { toast('Please login first.', 'error'); return; }
  if (currentRoles.length === 0) { toast('Add at least one required role.', 'error'); return; }
  const project = {
    id: uid(),
    title:       document.getElementById('proj-title').value.trim(),
    description: document.getElementById('proj-desc').value.trim(),
    roles:       [...currentRoles],
    techStack:   document.getElementById('proj-tech').value.trim(),
    deadline:    document.getElementById('proj-deadline').value,
    status:      document.getElementById('proj-status').value || 'open',
    ownerId:     user.id,
    ownerName:   user.name,
    createdAt:   new Date().toISOString()
  };
  const projects = getProjects();
  projects.unshift(project);
  saveProjects(projects);
  // log activity
  logActivity('status', `<strong>${escHtml(user.name)}</strong> created project "<strong>${escHtml(project.title)}</strong>"`, project.id);
  // notify matching users
  notifyMatchingUsers(project);
  // reset form
  document.getElementById('proj-title').value    = '';
  document.getElementById('proj-desc').value     = '';
  document.getElementById('proj-tech').value     = '';
  document.getElementById('proj-deadline').value = '';
  document.getElementById('proj-status').value   = 'open';
  currentRoles = []; renderRoleChips();
  const s = document.getElementById('create-success');
  s.style.display = 'flex';
  setTimeout(() => s.style.display = 'none', 3000);
  toast('Project posted! 🚀', 'success');
  setTimeout(() => showPage('feed'), 1200);
}

// ===== SKILL MATCHING ENGINE =====
const SKILL_MAP = {
  'react':        ['frontend','react'],
  'vue':          ['frontend','vue'],
  'angular':      ['frontend','angular'],
  'html':         ['frontend','ui'],
  'css':          ['frontend','ui','design'],
  'javascript':   ['frontend','full stack'],
  'typescript':   ['frontend','full stack'],
  'node':         ['backend','full stack'],
  'express':      ['backend','full stack'],
  'django':       ['backend','python'],
  'flask':        ['backend','python'],
  'python':       ['backend','ml','data','ai'],
  'java':         ['backend','android'],
  'spring':       ['backend'],
  'ml':           ['ml','ai','machine learning'],
  'machine learning': ['ml','ai'],
  'tensorflow':   ['ml','ai','deep learning'],
  'pytorch':      ['ml','ai'],
  'data':         ['data science','ml','ai'],
  'sql':          ['backend','data science'],
  'mongodb':      ['backend','full stack'],
  'postgresql':   ['backend','data science'],
  'flutter':      ['android','ios','mobile'],
  'react native': ['android','ios','mobile'],
  'android':      ['android','mobile'],
  'ios':          ['ios','mobile'],
  'swift':        ['ios'],
  'kotlin':       ['android'],
  'figma':        ['design','ui/ux'],
  'ui':           ['design','ui/ux','frontend'],
  'ux':           ['design','ui/ux'],
  'design':       ['design','ui/ux'],
  'devops':       ['devops','cloud'],
  'docker':       ['devops'],
  'kubernetes':   ['devops'],
  'aws':          ['devops','cloud'],
  'firebase':     ['backend','full stack','android'],
};
function getMatchScore(userSkills, projectRoles) {
  if (!userSkills || !userSkills.trim()) return 0;
  const skillArr = userSkills.toLowerCase().split(',').map(s => s.trim());
  const roleStr  = projectRoles.join(' ').toLowerCase();
  let score = 0;
  for (const skill of skillArr) {
    if (roleStr.includes(skill)) { score += 30; continue; }
    const mapped = SKILL_MAP[skill] || [];
    for (const kw of mapped) { if (roleStr.includes(kw)) { score += 20; break; } }
  }
  return Math.min(score, 99);
}

// Push match notifications to all users when a new project is created
function notifyMatchingUsers(project) {
  const users = getUsers();
  for (const u of users) {
    if (u.id === project.ownerId) continue;
    const score = getMatchScore(u.skills || '', project.roles || []);
    if (score >= 40) {
      pushNotif(u.id, 'match',
        `New project <strong>"${escHtml(project.title)}"</strong> matches your skills — ${score}% fit!`,
        project.id);
    }
  }
}

function renderMatchSection(user, allProjects, requests) {
  const section = document.getElementById('match-section');
  if (!user || !user.skills || !user.skills.trim()) { section.style.display = 'none'; return; }
  const scored = allProjects
    .filter(p => p.ownerId !== user.id && (p.status||'open') !== 'completed')
    .map(p => ({ ...p, score: getMatchScore(user.skills, p.roles || []) }))
    .filter(p => p.score >= 20)
    .sort((a,b) => b.score - a.score)
    .slice(0, 3);
  if (scored.length === 0) { section.style.display = 'none'; return; }
  section.style.display = 'block';
  document.getElementById('match-grid').innerHTML = scored.map(p => buildCard(p, user, requests, p.score)).join('');
}

// ===== FEED =====
function renderFeed() {
  const user     = getCurrentUser();
  const projects = getProjects();
  const requests = getRequests();
  // trending
  const counts = {};
  requests.forEach(r => { counts[r.projectId] = (counts[r.projectId]||0)+1; });
  const topEntry = Object.entries(counts).sort((a,b)=>b[1]-a[1])[0];
  const banner = document.getElementById('trending-banner');
  if (topEntry) {
    const topProj = projects.find(p => p.id === topEntry[0]);
    if (topProj) {
      document.getElementById('trending-text').innerHTML =
        `<strong>Trending:</strong> &ldquo;${escHtml(topProj.title)}&rdquo; — ${topEntry[1]} applicant(s)!`;
      banner.style.display = 'flex';
    } else banner.style.display = 'none';
  } else banner.style.display = 'none';
  renderMatchSection(user, projects, requests);
  filterProjects();
}

function filterProjects() {
  const user       = getCurrentUser();
  const allProjects= getProjects();
  const requests   = getRequests();
  const analytics  = getAnalytics();
  const search     = document.getElementById('search-input').value.toLowerCase();
  const roleFilter = document.getElementById('filter-role').value.toLowerCase();
  const statusF    = document.getElementById('filter-status')?.value || '';
  const sort       = document.getElementById('filter-sort').value;

  let filtered = allProjects.filter(p => {
    const matchSearch = !search ||
      p.title.toLowerCase().includes(search) ||
      p.description.toLowerCase().includes(search) ||
      (p.roles||[]).some(r => r.toLowerCase().includes(search)) ||
      (p.techStack||'').toLowerCase().includes(search);
    const matchRole   = !roleFilter || (p.roles||[]).some(r => r.toLowerCase().includes(roleFilter));
    const matchStatus = !statusF || (p.status||'open') === statusF;
    return matchSearch && matchRole && matchStatus;
  });

  filtered.sort((a,b) => {
    if (sort === 'oldest') return new Date(a.createdAt) - new Date(b.createdAt);
    if (sort === 'views')  return (analytics[b.id]?.views||0) - (analytics[a.id]?.views||0);
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  const grid  = document.getElementById('projects-grid');
  const empty = document.getElementById('feed-empty');
  const count = document.getElementById('project-count');
  if (filtered.length === 0) {
    grid.innerHTML = '';
    empty.style.display = 'block';
    if (count) count.textContent = '0 projects';
    return;
  }
  empty.style.display = 'none';
  if (count) count.textContent = `${filtered.length} project${filtered.length!==1?'s':''}`;
  // Pass per-card match score so the indicator shows on ALL cards, not just the match section
  grid.innerHTML = filtered.map(p => {
    const score = user?.skills ? getMatchScore(user.skills, p.roles || []) : 0;
    return buildCard(p, user, requests, score > 0 ? score : null);
  }).join('');
}

// ===== MATCH SCORE → COLOR TIER =====
// Returns { tier: 'high'|'mid'|'low'|null, label, icon, pill CSS class }
function matchTier(score) {
  if (!score || score === 0) return null;
  if (score >= 70) return { tier:'high', label:`${score}% match`, icon:'fa-circle-check', cls:'match-high' };
  if (score >= 40) return { tier:'mid',  label:`${score}% match`, icon:'fa-bolt',         cls:'match-mid'  };
  return              { tier:'low',  label:`${score}% match`, icon:'fa-circle-minus', cls:'match-low'  };
}

// ===== TEAM SLOTS MINI ROW (card-level) =====
function buildTeamSlotsHtml(roles, acceptedRequests) {
  if (!roles || roles.length === 0) return '';
  // show max 4 slots to keep card compact
  const visible = roles.slice(0, 4);
  const more    = roles.length > 4 ? roles.length - 4 : 0;
  const chips   = visible.map((role, i) => {
    const filled = !!acceptedRequests[i];
    // shorten long role names for card display
    const short = role.replace(' Developer','').replace(' Engineer','').replace(' Designer','').replace(' Scientist','');
    return `<span class="slot-chip ${filled ? 'slot-filled' : 'slot-open'}" title="${escHtml(role)} — ${filled ? 'filled' : 'open'}">
      <i class="fa-solid ${filled ? 'fa-circle-check' : 'fa-circle-plus'}"></i>
      ${escHtml(short)}
    </span>`;
  }).join('');
  const moreChip = more > 0 ? `<span class="slot-chip slot-more">+${more}</span>` : '';
  return `<div class="card-slots">${chips}${moreChip}</div>`;
}

// ===== BUILD CARD HTML =====
function buildCard(p, user, requests, matchScore) {
  const isNew      = (Date.now() - new Date(p.createdAt).getTime()) < 86400000;
  const projReqs   = requests.filter(r => r.projectId === p.id);
  const isHot      = projReqs.length >= 2;
  const accepted   = projReqs.filter(r => r.status === 'accepted');
  const req        = projReqs.find(r => r.userId === user?.id);
  const isOwner    = p.ownerId === user?.id;
  const stats      = getProjectAnalytics(p.id);
  const bookmarked = isBookmarked(p.id);
  const status     = p.status || 'open';

  // --- Join button ---
  let btnHtml = '';
  if (isOwner) {
    btnHtml = `<button class="join-btn owner" disabled><i class="fa-solid fa-crown"></i> Owner</button>`;
  } else if (status === 'completed') {
    btnHtml = `<button class="join-btn sent" disabled><i class="fa-solid fa-flag-checkered"></i> Completed</button>`;
  } else if (req?.status === 'accepted') {
    btnHtml = `<button class="join-btn accepted" disabled><i class="fa-solid fa-circle-check"></i> Accepted</button>`;
  } else if (req?.status === 'rejected') {
    btnHtml = `<button class="join-btn sent" disabled><i class="fa-solid fa-ban"></i> Rejected</button>`;
  } else if (req) {
    btnHtml = `<button class="join-btn sent" disabled><i class="fa-solid fa-clock"></i> Sent</button>`;
  } else {
    btnHtml = `<button class="join-btn" onclick="joinProject(event,'${p.id}')"><i class="fa-solid fa-user-plus"></i> Join</button>`;
  }

  const statusLabel   = { open:'Open', 'in-progress':'In Progress', completed:'Completed' };
  const statusDotHtml = '<span class="proj-status-dot"></span>';

  // --- Role tags (top of card) ---
  const rolesHtml = (p.roles||[]).slice(0,3).map(r => `<span class="tag role">${escHtml(r)}</span>`).join('');
  const moreRoles = (p.roles||[]).length > 3 ? `<span class="tag">+${(p.roles||[]).length - 3}</span>` : '';

  // --- Tech stack ---
  const techHtml = p.techStack
    ? p.techStack.split(',').slice(0,4).map(t => `<span class="tag tech">${escHtml(t.trim())}</span>`).join('')
    : '';

  // --- Match indicator (shown on ALL cards when user has skills) ---
  const tier = matchTier(matchScore);
  const matchPillHtml = tier
    ? `<span class="match-pill ${tier.cls}"><i class="fa-solid ${tier.icon}"></i> ${tier.label}</span>`
    : '';

  // --- Team slots mini row ---
  const teamSlotsHtml = buildTeamSlotsHtml(p.roles, accepted);

  return `
    <div class="project-card" onclick="openModal('${p.id}')">

      <!-- Top bar: badges + bookmark -->
      <div class="card-top-bar">
        <div class="card-badges">
          ${isNew ? '<span class="card-badge new"><i class="fa-solid fa-star"></i> New</span>' : ''}
          ${isHot ? '<span class="card-badge hot">🔥 Hot</span>' : ''}
          <span class="proj-status ${status}">${statusDotHtml} ${statusLabel[status]||'Open'}</span>
        </div>
        <button class="bookmark-btn ${bookmarked?'saved':''}"
          onclick="toggleBookmark(event,'${p.id}')"
          title="${bookmarked?'Remove bookmark':'Save project'}">
          <i class="fa-${bookmarked?'solid':'regular'} fa-bookmark"></i>
        </button>
      </div>

      <!-- Match pill — full width, prominent -->
      ${matchPillHtml}

      <!-- Title & description -->
      <div class="card-title">${escHtml(p.title)}</div>
      <div class="card-desc">${escHtml(p.description)}</div>

      <!-- Roles tags -->
      <div class="card-tags">${rolesHtml}${moreRoles}</div>

      <!-- Tech stack -->
      ${techHtml ? `<div class="card-tags">${techHtml}</div>` : ''}

      <!-- Team slots — the visual wow factor -->
      ${teamSlotsHtml}

      <!-- Analytics micro row -->
      <div class="card-analytics">
        <span><i class="fa-solid fa-eye"></i> ${stats.views}</span>
        <span><i class="fa-solid fa-paper-plane"></i> ${stats.requests} applied</span>
        <span><i class="fa-solid fa-users"></i> ${accepted.length}/${(p.roles||[]).length} filled</span>
      </div>

      <!-- Footer: owner + join button -->
      <div class="card-footer">
        <div class="card-owner">
          <div class="avatar-sm" style="background:${avatarColor(p.ownerName)}">${initials(p.ownerName)}</div>
          <div>
            <div style="font-weight:600">${escHtml(p.ownerName)}</div>
            <div style="font-size:0.7rem;color:var(--text-4)">${timeAgo(p.createdAt)}</div>
          </div>
        </div>
        ${btnHtml}
      </div>
    </div>`;
}

function joinProject(e, projectId) {
  e.stopPropagation();
  const user = getCurrentUser();
  if (!user) { toast('Please login to join.', 'error'); return; }
  const requests = getRequests();
  if (requests.find(r => r.projectId===projectId && r.userId===user.id)) {
    toast('You already applied!', 'info'); return;
  }
  // check project status
  const project = getProjects().find(p => p.id === projectId);
  if (project && project.status === 'completed') { toast('This project is completed.', 'error'); return; }

  requests.push({ id: uid(), projectId, userId: user.id, userName: user.name, userEmail: user.email, status: 'pending', createdAt: new Date().toISOString() });
  saveRequests(requests);
  trackRequest(projectId);
  // notify project owner
  if (project) {
    pushNotif(project.ownerId, 'join',
      `<strong>${escHtml(user.name)}</strong> wants to join your project <strong>"${escHtml(project.title)}"</strong>`,
      projectId);
    logActivity('request', `<strong>${escHtml(user.name)}</strong> applied to join <strong>"${escHtml(project.title)}"</strong>`, projectId);
  }
  toast('Join request sent! ✉️', 'success');
  renderFeed();
}

// ===== MODAL with ANALYTICS + TEAM VIEW =====
function openModal(projectId) {
  const user     = getCurrentUser();
  const projects = getProjects();
  const requests = getRequests();
  const p = projects.find(x => x.id === projectId);
  if (!p) return;

  // track view
  trackView(projectId);
  const stats = getProjectAnalytics(projectId);

  const req          = requests.find(r => r.projectId===p.id && r.userId===user?.id);
  const isOwner      = p.ownerId === user?.id;
  const projRequests = requests.filter(r => r.projectId===p.id);
  const accepted     = projRequests.filter(r => r.status==='accepted');
  const status       = p.status || 'open';
  const bookmarked   = isBookmarked(p.id);

  let btnHtml = '';
  if (isOwner) {
    btnHtml = `<button class="btn-ghost btn-sm" onclick="showPage('dashboard')"><i class="fa-solid fa-gauge"></i> Manage</button>`;
  } else if (status === 'completed') {
    btnHtml = `<span class="status-badge" style="background:var(--surface-2);color:var(--text-3)"><i class="fa-solid fa-flag-checkered"></i> Completed</span>`;
  } else if (req?.status==='accepted') {
    btnHtml = `<span class="status-badge accepted"><i class="fa-solid fa-circle-check"></i> You're In!</span>`;
  } else if (req) {
    btnHtml = `<span class="status-badge ${req.status}">${req.status}</span>`;
  } else {
    btnHtml = `<button class="btn-primary" onclick="joinFromModal('${p.id}')"><i class="fa-solid fa-user-plus"></i> Join Project</button>`;
  }

  const statusLabel = { open:'Open', 'in-progress':'In Progress', completed:'Completed' };

  // team roles
  const teamRolesHtml = (p.roles||[]).map((role, i) => {
    const filledBy = accepted[i];
    return `<div class="role-status-row">
      <div class="role-dot ${filledBy?'filled':'open'}"></div>
      <span class="role-name">${escHtml(role)}</span>
      ${filledBy
        ? `<span class="role-filled-badge yes"><i class="fa-solid fa-check"></i> ${escHtml(filledBy.userName)}</span>`
        : `<span class="role-filled-badge no">Open</span>`}
    </div>`;
  }).join('');

  // team chips
  const teamChips = accepted.length > 0
    ? `<div class="team-grid">
        <div class="team-member-chip">
          <div class="avatar-sm" style="background:${avatarColor(p.ownerName)};width:24px;height:24px;font-size:.65rem">${initials(p.ownerName)}</div>
          ${escHtml(p.ownerName)} <span style="font-size:.65rem;color:var(--primary);font-weight:700">owner</span>
        </div>
        ${accepted.map(r=>`<div class="team-member-chip">
          <div class="avatar-sm" style="background:${avatarColor(r.userName)};width:24px;height:24px;font-size:.65rem">${initials(r.userName)}</div>
          ${escHtml(r.userName)}</div>`).join('')}
      </div>`
    : `<p style="font-size:.875rem;color:var(--text-3)">No members yet — be the first to join!</p>`;

  // recommended users
  const users        = getUsers();
  const recUsers     = users
    .filter(u => u.id !== p.ownerId)
    .map(u => ({ ...u, score: getMatchScore(u.skills||'', p.roles||[]) }))
    .filter(u => u.score >= 20)
    .sort((a,b) => b.score - a.score)
    .slice(0,4);

  const recUsersHtml = recUsers.length > 0
    ? `<div class="team-grid">${recUsers.map(u=>`
        <div class="team-member-chip" title="${u.score}% skill match">
          <div class="avatar-sm" style="background:${avatarColor(u.name)};width:24px;height:24px;font-size:.65rem">${initials(u.name)}</div>
          ${escHtml(u.name)} <span style="font-size:.65rem;color:var(--secondary);font-weight:700">${u.score}%</span>
        </div>`).join('')}
      </div>`
    : `<p style="font-size:.875rem;color:var(--text-3)">No strong skill matches found.</p>`;

  document.getElementById('modal-content').innerHTML = `
    <h2 class="modal-title">${escHtml(p.title)}</h2>
    <div class="card-meta" style="margin-bottom:18px;flex-wrap:wrap;gap:8px;">
      <div class="avatar-sm" style="background:${avatarColor(p.ownerName)};width:22px;height:22px;font-size:.65rem">${initials(p.ownerName)}</div>
      <strong>${escHtml(p.ownerName)}</strong>
      <span style="color:var(--border)">·</span>
      <span class="proj-status ${status}"><span class="proj-status-dot"></span> ${statusLabel[status]||'Open'}</span>
      <span style="color:var(--border)">·</span>
      <span>${timeAgo(p.createdAt)}</span>
      ${p.deadline ? `<span style="color:var(--border)">·</span><span><i class="fa-solid fa-calendar" style="color:var(--primary)"></i> Due ${p.deadline}</span>` : ''}
    </div>

    <!-- Analytics -->
    <div class="modal-section">
      <div class="modal-section-label">Project Analytics</div>
      <div class="analytics-grid">
        <div class="analytic-box"><div class="a-num">${stats.views}</div><div class="a-label">Views</div></div>
        <div class="analytic-box"><div class="a-num">${stats.requests}</div><div class="a-label">Applicants</div></div>
        <div class="analytic-box"><div class="a-num">${stats.accepted}</div><div class="a-label">Accepted</div></div>
      </div>
    </div>

    <div class="modal-section">
      <div class="modal-section-label">About the Project</div>
      <div class="modal-desc">${escHtml(p.description)}</div>
    </div>

    <div class="modal-section">
      <div class="modal-section-label">Team Roles (${(p.roles||[]).length} total · ${accepted.length} filled)</div>
      ${teamRolesHtml}
    </div>

    ${p.techStack ? `<div class="modal-section">
      <div class="modal-section-label">Tech Stack</div>
      <div class="card-tags">${p.techStack.split(',').map(t=>`<span class="tag tech">${escHtml(t.trim())}</span>`).join('')}</div>
    </div>` : ''}

    <div class="modal-section">
      <div class="modal-section-label">Current Team (${accepted.length + 1} member${accepted.length!==0?'s':''})</div>
      ${teamChips}
    </div>

    <div class="modal-section">
      <div class="modal-section-label"><i class="fa-solid fa-wand-magic-sparkles" style="color:var(--secondary)"></i> Recommended Users for this Project</div>
      ${recUsersHtml}
    </div>

    <div class="modal-footer">
      <div style="display:flex;align-items:center;gap:10px;">
        <div class="card-owner">
          <div class="avatar-sm" style="background:${avatarColor(p.ownerName)}">${initials(p.ownerName)}</div>
          <div>
            <div style="font-weight:600;font-size:.875rem">${escHtml(p.ownerName)}</div>
            <div style="font-size:.72rem;color:var(--text-3)">Project Owner</div>
          </div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <button class="bookmark-btn ${bookmarked?'saved':''}" onclick="toggleBookmark(event,'${p.id}')" style="font-size:1rem;padding:6px 10px;" title="${bookmarked?'Remove bookmark':'Save project'}">
          <i class="fa-${bookmarked?'solid':'regular'} fa-bookmark"></i>
        </button>
        ${btnHtml}
      </div>
    </div>`;

  document.getElementById('modal-overlay').classList.add('open');
}

function joinFromModal(projectId) {
  joinProject({ stopPropagation:()=>{} }, projectId);
  closeModalBtn();
}
function closeModal(e) { if (e.target === document.getElementById('modal-overlay')) closeModalBtn(); }
function closeModalBtn() { document.getElementById('modal-overlay').classList.remove('open'); }

// ===== PROFILE =====
function renderProfile() {
  const user     = getCurrentUser(); if (!user) return;
  const projects = getProjects();
  const requests = getRequests();
  const av = document.getElementById('profile-avatar');
  av.textContent = initials(user.name);
  av.style.background = `linear-gradient(135deg, ${avatarColor(user.name)}, #7c3aed)`;
  document.getElementById('profile-name').textContent = user.name;
  document.getElementById('profile-email').innerHTML =
    `<i class="fa-solid fa-envelope"></i> ${escHtml(user.email)}`;
  document.getElementById('profile-branch-year').innerHTML =
    `<i class="fa-solid fa-graduation-cap"></i> ${escHtml(user.branch||'Branch not set')} · ${escHtml(user.year||'Year not set')}`;
  const skillsEl = document.getElementById('profile-skills');
  skillsEl.innerHTML = user.skills
    ? user.skills.split(',').map(s=>s.trim()).filter(Boolean)
        .map(s=>`<span class="tag skill">${escHtml(s)}</span>`).join('')
    : '<span style="font-size:.8rem;color:var(--text-4)">No skills added yet.</span>';
  const myProjects = projects.filter(p => p.ownerId===user.id);
  document.getElementById('my-projects-empty').style.display = myProjects.length?'none':'block';
  document.getElementById('my-projects-list').innerHTML = myProjects.map(p=>smallCard(p)).join('');
  const joined = projects.filter(p =>
    requests.some(r => r.projectId===p.id && r.userId===user.id && r.status==='accepted')
  );
  document.getElementById('joined-projects-empty').style.display = joined.length?'none':'block';
  document.getElementById('joined-projects-list').innerHTML = joined.map(p=>smallCard(p)).join('');
}
function smallCard(p) {
  const status = p.status || 'open';
  const statusLabel = { open:'Open', 'in-progress':'In Progress', completed:'Completed' };
  return `
    <div class="project-card" onclick="openModal('${p.id}')">
      <div class="card-title" style="font-size:.9rem">${escHtml(p.title)}</div>
      <div class="card-tags">${(p.roles||[]).slice(0,2).map(r=>`<span class="tag role">${escHtml(r)}</span>`).join('')}</div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:4px;">
        <span class="card-meta"><i class="fa-regular fa-clock"></i> ${timeAgo(p.createdAt)}</span>
        <span class="proj-status ${status}" style="font-size:.65rem"><span class="proj-status-dot"></span> ${statusLabel[status]||'Open'}</span>
      </div>
    </div>`;
}
function showEditProfile() {
  const user = getCurrentUser();
  document.getElementById('edit-branch').value = user.branch||'';
  document.getElementById('edit-year').value   = user.year||'';
  document.getElementById('edit-skills').value = user.skills||'';
  const form = document.getElementById('edit-profile-form');
  form.style.display = 'flex';
  form.scrollIntoView({ behavior:'smooth' });
}
function hideEditProfile() { document.getElementById('edit-profile-form').style.display = 'none'; }
function saveProfile() {
  const user = getCurrentUser();
  user.branch = document.getElementById('edit-branch').value.trim();
  user.year   = document.getElementById('edit-year').value;
  user.skills = document.getElementById('edit-skills').value.trim();
  const users = getUsers();
  const idx   = users.findIndex(u => u.id===user.id);
  if (idx !== -1) { users[idx] = user; saveUsers(users); }
  saveCurrentUser(user);
  hideEditProfile();
  renderProfile();
  toast('Profile updated! ✨', 'success');
}

// ===== DASHBOARD =====
function renderDashboard() {
  const user     = getCurrentUser(); if (!user) return;
  const projects = getProjects().filter(p => p.ownerId===user.id);
  const requests = getRequests();
  const allReqs  = requests.filter(r => projects.map(p=>p.id).includes(r.projectId));
  const pending  = allReqs.filter(r => r.status==='pending').length;
  const accepted = allReqs.filter(r => r.status==='accepted').length;

  document.getElementById('stats-row').innerHTML = `
    <div class="stat-card"><div class="stat-num">${projects.length}</div><div class="stat-label">My Projects</div></div>
    <div class="stat-card"><div class="stat-num">${allReqs.length}</div><div class="stat-label">Total Requests</div></div>
    <div class="stat-card"><div class="stat-num" style="color:var(--warning)">${pending}</div><div class="stat-label">Pending</div></div>
    <div class="stat-card"><div class="stat-num" style="color:var(--success)">${accepted}</div><div class="stat-label">Accepted</div></div>`;

  const container = document.getElementById('dashboard-projects');
  const empty     = document.getElementById('dashboard-empty');

  if (projects.length === 0) {
    container.innerHTML = ''; empty.style.display = 'block';
    document.getElementById('activity-section').style.display = 'none';
    return;
  }
  empty.style.display = 'none';
  const statusLabel = { open:'Open', 'in-progress':'In Progress', completed:'Completed' };

  container.innerHTML = projects.map(p => {
    const projReqs = requests.filter(r => r.projectId===p.id);
    const status   = p.status || 'open';
    const stats    = getProjectAnalytics(p.id);

    const reqRows = projReqs.length === 0
      ? `<div class="no-requests"><i class="fa-solid fa-inbox"></i> No join requests yet</div>`
      : projReqs.map(r => `
          <div class="request-row">
            <div class="req-user">
              <div class="avatar-sm" style="background:${avatarColor(r.userName)}">${initials(r.userName)}</div>
              <div>
                <div class="req-name">${escHtml(r.userName)}</div>
                <div class="req-email">${escHtml(r.userEmail)} · ${timeAgo(r.createdAt)}</div>
              </div>
            </div>
            <div class="req-actions">
              ${r.status==='pending'
                ? `<button class="btn-success btn-sm" onclick="handleRequest('${r.id}','accepted')"><i class="fa-solid fa-check"></i> Accept</button>
                   <button class="btn-danger btn-sm"  onclick="handleRequest('${r.id}','rejected')"><i class="fa-solid fa-xmark"></i> Reject</button>`
                : `<span class="status-badge ${r.status}">${r.status}</span>`}
            </div>
          </div>`).join('');

    return `
      <div class="dashboard-project-block">
        <div class="dbp-header">
          <div>
            <div class="dbp-title" style="display:flex;align-items:center;gap:8px;">
              ${escHtml(p.title)}
              <span class="proj-status ${status}"><span class="proj-status-dot"></span> ${statusLabel[status]||'Open'}</span>
            </div>
            <div class="dbp-meta">
              <span><i class="fa-solid fa-eye"></i> ${stats.views} views</span>
              <span><i class="fa-solid fa-people-group"></i> ${projReqs.length} request(s)</span>
              <span><i class="fa-solid fa-user-check"></i> ${stats.accepted} accepted</span>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <div class="status-changer">
              <label>Status:</label>
              <select onchange="changeProjectStatus('${p.id}', this.value)">
                <option value="open"        ${status==='open'        ?'selected':''}>Open</option>
                <option value="in-progress" ${status==='in-progress' ?'selected':''}>In Progress</option>
                <option value="completed"   ${status==='completed'   ?'selected':''}>Completed</option>
              </select>
            </div>
            <button class="btn-ghost btn-sm" onclick="openModal('${p.id}')"><i class="fa-solid fa-eye"></i></button>
            <button class="btn-danger btn-sm" onclick="deleteProject('${p.id}')"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>
        <div>${reqRows}</div>
      </div>`;
  }).join('');

  // Activity Feed
  const myProjIds = projects.map(p => p.id);
  const logs = getActivity().filter(l => myProjIds.includes(l.projectId)).slice(0, 20);
  const actSection = document.getElementById('activity-section');
  const actFeed    = document.getElementById('activity-feed');
  if (logs.length > 0) {
    actSection.style.display = 'block';
    const iconMap = { join:'fa-handshake accept', status:'fa-rotate status', request:'fa-paper-plane request', accept:'fa-check accept', reject:'fa-xmark reject' };
    actFeed.innerHTML = logs.map(l => {
      const cls = l.type==='accept'?'accept':l.type==='reject'?'reject':l.type==='status'?'status':l.type==='join'?'join':'request';
      const icon = { join:'fa-handshake',status:'fa-rotate',request:'fa-paper-plane',accept:'fa-check',reject:'fa-xmark' }[l.type]||'fa-bolt';
      return `<div class="activity-item">
        <div class="activity-icon ${cls}"><i class="fa-solid ${icon}"></i></div>
        <div class="activity-body">${l.text}</div>
        <div class="activity-time">${timeAgo(l.ts)}</div>
      </div>`;
    }).join('') || '<div class="activity-empty">No activity yet.</div>';
  } else {
    actSection.style.display = 'none';
  }
}

function changeProjectStatus(projectId, newStatus) {
  const projects = getProjects();
  const idx = projects.findIndex(p => p.id === projectId);
  if (idx === -1) return;
  const oldStatus = projects[idx].status || 'open';
  projects[idx].status = newStatus;
  saveProjects(projects);
  const statusLabel = { open:'Open', 'in-progress':'In Progress', completed:'Completed' };
  logActivity('status',
    `Project <strong>"${escHtml(projects[idx].title)}"</strong> status changed to <strong>${statusLabel[newStatus]}</strong>`,
    projectId);
  toast(`Status updated to "${statusLabel[newStatus]}"`, 'success');
  renderDashboard();
}

function handleRequest(reqId, status) {
  const requests = getRequests();
  const idx = requests.findIndex(r => r.id===reqId);
  if (idx === -1) return;
  requests[idx].status = status;
  saveRequests(requests);
  // notify applicant
  const r = requests[idx];
  const project = getProjects().find(p => p.id === r.projectId);
  if (project) {
    if (status === 'accepted') {
      trackAccepted(r.projectId);
      pushNotif(r.userId, 'accept',
        `🎉 Your request to join <strong>"${escHtml(project.title)}"</strong> was <strong>accepted</strong>!`,
        r.projectId);
      logActivity('accept',
        `<strong>${escHtml(r.userName)}</strong> was accepted into <strong>"${escHtml(project.title)}"</strong>`,
        r.projectId);
    } else {
      pushNotif(r.userId, 'reject',
        `Your request to join <strong>"${escHtml(project.title)}"</strong> was rejected.`,
        r.projectId);
      logActivity('reject',
        `<strong>${escHtml(r.userName)}</strong>'s request to <strong>"${escHtml(project.title)}"</strong> was rejected`,
        r.projectId);
    }
  }
  toast(status==='accepted' ? '✅ Accepted!' : '❌ Rejected.', status==='accepted'?'success':'info');
  renderDashboard();
}

function deleteProject(projectId) {
  if (!confirm('Delete this project? This cannot be undone.')) return;
  saveProjects(getProjects().filter(p => p.id!==projectId));
  saveRequests(getRequests().filter(r => r.projectId!==projectId));
  toast('Project deleted.', 'info');
  renderDashboard();
}

// ===== SEED DEMO DATA =====
function seedDemoData() {
  if (localStorage.getItem('cch_seeded')) return;
  const users = [
    { id:'u1', name:'Arjun Sharma',  email:'arjun@college.edu',  password:'demo123', branch:'CSE', year:'3rd Year', skills:'React, Node.js, MongoDB' },
    { id:'u2', name:'Priya Nair',    email:'priya@college.edu',  password:'demo123', branch:'ECE', year:'2nd Year', skills:'Python, ML, TensorFlow'  },
    { id:'u3', name:'Rohan Mehta',   email:'rohan@college.edu',  password:'demo123', branch:'IT',  year:'4th Year', skills:'Flutter, Firebase, UI/UX' },
  ];
  const projects = [
    { id:'p1', title:'AI-Powered Resume Builder',
      description:'Build a smart resume generator using NLP to tailor resumes to job descriptions. We need a full-stack team ready to ship fast.',
      roles:['Frontend Developer','ML/AI Engineer','Backend Developer'],
      techStack:'React, FastAPI, Python, OpenAI', deadline:'2026-07-01', status:'open',
      ownerId:'u1', ownerName:'Arjun Sharma', createdAt: new Date(Date.now()-2*3600000).toISOString() },
    { id:'p2', title:'Campus Lost & Found App',
      description:'A mobile-first platform for students to report and find lost items on campus with real-time notifications.',
      roles:['Android Developer','Backend Developer','UI/UX Designer'],
      techStack:'Flutter, Firebase, Figma', deadline:'2026-06-25', status:'in-progress',
      ownerId:'u3', ownerName:'Rohan Mehta', createdAt: new Date(Date.now()-5*3600000).toISOString() },
    { id:'p3', title:'Student Skill Exchange Platform',
      description:'A peer-to-peer learning platform where students barter skills — Skillshare for campuses with a credit system.',
      roles:['Full Stack Developer','UI/UX Designer','Data Scientist'],
      techStack:'Next.js, PostgreSQL, TailwindCSS', deadline:'', status:'open',
      ownerId:'u2', ownerName:'Priya Nair', createdAt: new Date(Date.now()-12*3600000).toISOString() },
    { id:'p4', title:'Hackathon Team Matcher',
      description:'Algorithm-driven platform that matches hackathon participants by complementary skills using a swipe-based UI.',
      roles:['Frontend Developer','Backend Developer','ML/AI Engineer'],
      techStack:'React, Node.js, Socket.io', deadline:'2026-07-10', status:'open',
      ownerId:'u1', ownerName:'Arjun Sharma', createdAt: new Date(Date.now()-24*3600000).toISOString() },
    { id:'p5', title:'Attendance Tracker with Face Recognition',
      description:'Automate class attendance using facial recognition. Professors get instant reports and students get real-time alerts.',
      roles:['ML/AI Engineer','Backend Developer','Android Developer'],
      techStack:'Python, OpenCV, Flask, React Native', deadline:'2026-08-01', status:'completed',
      ownerId:'u2', ownerName:'Priya Nair', createdAt: new Date(Date.now()-2*86400000).toISOString() },
  ];
  const requests = [
    { id:'r1', projectId:'p1', userId:'u2', userName:'Priya Nair',  userEmail:'priya@college.edu', status:'pending',  createdAt: new Date(Date.now()-3600000).toISOString() },
    { id:'r2', projectId:'p1', userId:'u3', userName:'Rohan Mehta', userEmail:'rohan@college.edu', status:'accepted', createdAt: new Date(Date.now()-7200000).toISOString() },
    { id:'r3', projectId:'p2', userId:'u1', userName:'Arjun Sharma',userEmail:'arjun@college.edu', status:'pending',  createdAt: new Date(Date.now()-1800000).toISOString() },
  ];
  // seed some analytics
  const analytics = {
    p1:{ views:24, requests:3, accepted:1 },
    p2:{ views:18, requests:2, accepted:0 },
    p3:{ views:11, requests:1, accepted:0 },
    p4:{ views:9,  requests:0, accepted:0 },
    p5:{ views:31, requests:4, accepted:2 },
  };
  // seed activity logs
  const activity = [
    { id:'a1', type:'request', text:`<strong>Priya Nair</strong> applied to join <strong>"AI-Powered Resume Builder"</strong>`, projectId:'p1', ts: new Date(Date.now()-3600000).toISOString() },
    { id:'a2', type:'accept',  text:`<strong>Rohan Mehta</strong> was accepted into <strong>"AI-Powered Resume Builder"</strong>`, projectId:'p1', ts: new Date(Date.now()-7200000).toISOString() },
    { id:'a3', type:'request', text:`<strong>Arjun Sharma</strong> applied to join <strong>"Campus Lost & Found App"</strong>`, projectId:'p2', ts: new Date(Date.now()-1800000).toISOString() },
    { id:'a4', type:'status',  text:`Project <strong>"Campus Lost & Found App"</strong> status changed to <strong>In Progress</strong>`, projectId:'p2', ts: new Date(Date.now()-900000).toISOString() },
  ];
  // seed demo notifications for u1
  const notifs = [
    { id:'n1', userId:'u1', type:'join',   text:`<strong>Priya Nair</strong> wants to join your project <strong>"AI-Powered Resume Builder"</strong>`, projectId:'p1', read:false, ts: new Date(Date.now()-3600000).toISOString() },
    { id:'n2', userId:'u1', type:'join',   text:`<strong>Arjun Sharma</strong> applied to join <strong>"Campus Lost & Found App"</strong>`, projectId:'p2', read:false, ts: new Date(Date.now()-1800000).toISOString() },
    { id:'n3', userId:'u2', type:'accept', text:`🎉 Your request to join <strong>"AI-Powered Resume Builder"</strong> was <strong>accepted</strong>!`, projectId:'p1', read:false, ts: new Date(Date.now()-600000).toISOString() },
  ];
  saveUsers(users); saveProjects(projects); saveRequests(requests);
  saveAnalytics(analytics); saveActivity(activity); saveNotifs(notifs);
  localStorage.setItem('cch_seeded','1');
}

// ===== INIT =====
(function init() {
  initTheme();
  seedDemoData();
  const user = getCurrentUser();
  if (user) {
    document.getElementById('navbar').style.display = 'flex';
    refreshNotifBadge();
    showPage('feed');
  } else {
    document.getElementById('page-login').classList.add('active');
  }
})();
