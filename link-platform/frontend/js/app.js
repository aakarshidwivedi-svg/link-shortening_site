// simple client-side script to interact with API
const API_BASE = '/api';

async function postJSON(url, data) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return res.json();
}

// login form
const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async e => {
    e.preventDefault();
    const email = e.target.email.value;
    const password = e.target.password.value;
    const result = await postJSON(API_BASE + '/auth/login', { email, password });
    if (result.token) {
      localStorage.setItem('token', result.token);
      window.location = 'dashboard.html';
    } else alert(result.error);
  });
}

// register form
const registerForm = document.getElementById('registerForm');
if (registerForm) {
  registerForm.addEventListener('submit', async e => {
    e.preventDefault();
    const email = e.target.email.value;
    const password = e.target.password.value;
    const result = await postJSON(API_BASE + '/auth/register', { email, password });
    if (result.token) {
      localStorage.setItem('token', result.token);
      window.location = 'dashboard.html';
    } else alert(result.error);
  });
}

// dashboard logic
async function fetchLinks() {
  const token = localStorage.getItem('token');
  const res = await fetch(API_BASE + '/links', { headers: { Authorization: 'Bearer ' + token } });
  return res.json();
}

async function loadDashboard(query='') {
  let url = API_BASE + '/links';
  if (query) url = API_BASE + '/links/search?q=' + encodeURIComponent(query);
  const token = localStorage.getItem('token');
  const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
  return res.json();
}

async function refreshLinks() {
  const links = await loadDashboard(document.getElementById('searchBox')?.value || '');
  const container = document.getElementById('linksList');
  if (container && Array.isArray(links)) {
    container.innerHTML = '';
    links.forEach(link => {
      const div = document.createElement('div');
      div.className = 'link-card';
      div.innerHTML = `
        <p>${link.originalUrl} &rarr; ${window.location.origin}/r/${link.shortCode}</p>
        <button onclick="copyToClipboard('${window.location.origin}/r/${link.shortCode}')">Copy</button>
        <div id="qrcode-${link._id}"></div>
      `;
      container.appendChild(div);
      new QRCode(document.getElementById('qrcode-' + link._id), {
        text: window.location.origin + '/r/' + link.shortCode,
        width: 100,
        height: 100,
      });
    });
    drawChart(links);
  }
}

function setupDashboardEvents() {
  const search = document.getElementById('searchBox');
  if (search) {
    search.addEventListener('input', () => refreshLinks());
  }
  const expCsv = document.getElementById('exportCsv');
  if (expCsv) expCsv.addEventListener('click', () => exportData('csv'));
  const expJson = document.getElementById('exportJson');
  if (expJson) expJson.addEventListener('click', () => exportData('json'));
}

async function exportData(format) {
  const token = localStorage.getItem('token');
  const res = await fetch(API_BASE + '/links/export?format=' + format, { headers: { Authorization: 'Bearer ' + token } });
  const blob = await res.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'analytics.' + format;
  a.click();
}

if (document.getElementById('linksList')) {
  setupDashboardEvents();
  refreshLinks();
  const newLinkForm = document.getElementById('newLinkForm');
  if (newLinkForm) {
    newLinkForm.addEventListener('submit', async e => {
      e.preventDefault();
      const url = e.target.originalUrl.value;
      const clickLimit = e.target.clickLimit.value;
      const expiry = e.target.expiry.value;
      const token = localStorage.getItem('token');
      const body = { originalUrl: url };
      if (clickLimit) body.clickLimit = clickLimit;
      if (expiry) body.expiresAt = expiry;
      const res = await fetch(API_BASE + '/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        newLinkForm.reset();
        refreshLinks();
      }
    });
  }
}

function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => alert('Link copied to clipboard')); 
}

function drawChart(links) {
  const ctx = document.getElementById('clickChart');
  if (!ctx) return;
  const labels = links.map(l => l.shortCode);
  const data = links.map(l => l.clicks);
  new Chart(ctx, {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Clicks', data, backgroundColor: 'rgba(75,192,192,0.4)' }] },
  });
}

if (document.getElementById('linksList')) {
  loadDashboard();
}
