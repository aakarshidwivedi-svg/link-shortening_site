// ===== DOM Elements =====
const urlInput = document.getElementById('urlInput');
const customId = document.getElementById('customId');
const category = document.getElementById('category');
const clickLimit = document.getElementById('clickLimit');
const shortenBtn = document.getElementById('shortenBtn');
const errorMessage = document.getElementById('errorMessage');
const resultCard = document.getElementById('resultCard');
const shortenedLink = document.getElementById('shortenedLink');
const copyBtn = document.getElementById('copyBtn');
const qrBtn = document.getElementById('qrBtn');
const newLinkBtn = document.getElementById('newLinkBtn');
const viewAnalyticsBtn = document.getElementById('viewAnalyticsBtn');
const qrModal = document.getElementById('qrModal');
const closeQrBtn = document.getElementById('closeQrBtn');
const qrCode = document.getElementById('qrCode');
const downloadQrBtn = document.getElementById('downloadQrBtn');
const analyticsModal = document.getElementById('analyticsModal');
const closeAnalyticsBtn = document.getElementById('closeAnalyticsBtn');
const analyticsContent = document.getElementById('analyticsContent');
const editModal = document.getElementById('editModal');
const closeEditBtn = document.getElementById('closeEditBtn');
const editShortId = document.getElementById('editShortId');
const editOriginalUrl = document.getElementById('editOriginalUrl');
const editCategory = document.getElementById('editCategory');
const editClickLimit = document.getElementById('editClickLimit');
const saveEditBtn = document.getElementById('saveEditBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const editError = document.getElementById('editError');
const linksTable = document.getElementById('tableBody');
const cardsGrid = document.getElementById('cardsGrid');
const searchInput = document.getElementById('searchInput');
const categoryFilter = document.getElementById('categoryFilter');
const sortBy = document.getElementById('sortBy');
const noResults = document.getElementById('noResults');
const themeToggle = document.getElementById('themeToggle');
const totalLinksEl = document.getElementById('totalLinks');
const totalClicksEl = document.getElementById('totalClicks');
const avgClicksEl = document.getElementById('avgClicks');
const mostClickedIdEl = document.getElementById('mostClickedId');
const copyToast = document.getElementById('copyToast');
const helpBtn = document.getElementById('helpBtn');
const keyboardHelp = document.getElementById('keyboardHelp');

// ===== State =====
let allLinks = [];
let currentShortId = null;
let categoryChart = null;
let topLinksChart = null;

// ===== Event Listeners =====
shortenBtn.addEventListener('click', shortenUrl);
urlInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') shortenUrl();
});
copyBtn.addEventListener('click', copyToClipboard);
qrBtn.addEventListener('click', generateQRCode);
downloadQrBtn.addEventListener('click', downloadQRCode);
newLinkBtn.addEventListener('click', resetForm);
closeQrBtn.addEventListener('click', closeQRModal);
viewAnalyticsBtn.addEventListener('click', showAnalytics);
closeAnalyticsBtn.addEventListener('click', closeAnalyticsModal);
closeEditBtn.addEventListener('click', closeEditModal);
cancelEditBtn.addEventListener('click', closeEditModal);
saveEditBtn.addEventListener('click', saveEditChanges);
searchInput.addEventListener('input', filterAndSortLinks);
categoryFilter.addEventListener('change', filterAndSortLinks);
sortBy.addEventListener('change', filterAndSortLinks);
themeToggle.addEventListener('click', toggleTheme);
helpBtn.addEventListener('click', toggleKeyboardHelp);

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'l') {
        e.preventDefault();
        urlInput.focus();
    } else if (e.ctrlKey && e.key === 'k') {
        e.preventDefault();
        toggleTheme();
    } else if (e.key === '?') {
        e.preventDefault();
        toggleKeyboardHelp();
    } else if (e.key === 'Escape') {
        closeQRModal();
        closeAnalyticsModal();
        keyboardHelp.classList.add('hidden');
    }
});

// ===== Theme Toggle =====
function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    updateThemeIcon();
}

function updateThemeIcon() {
    const isDark = document.body.classList.contains('dark-mode');
    themeToggle.querySelector('.theme-icon').textContent = isDark ? '☀️' : '🌙';
}

// ===== Keyboard Shortcuts =====
function toggleKeyboardHelp() {
    keyboardHelp.classList.toggle('hidden');
}

// Load theme preference
const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'dark') {
    document.body.classList.add('dark-mode');
    updateThemeIcon();
}

// ===== Shorten URL =====
async function shortenUrl() {
    const url = urlInput.value.trim();
    const customIdValue = customId.value.trim();
    const categoryValue = category.value;
    const clickLimitValue = clickLimit.value.trim();
    
    hideError();
    hideResult();

    if (!url) {
        showError('Please enter a URL');
        return;
    }

    if (!isValidUrl(url)) {
        showError('Please enter a valid URL (e.g., https://example.com)');
        return;
    }

    try {
        showLoading(true);
        const payload = { 
            originalUrl: url,
            category: categoryValue
        };

        if (customIdValue) {
            payload.customId = customIdValue;
        }

        if (clickLimitValue) {
            const limit = parseInt(clickLimitValue);
            if (isNaN(limit) || limit < 1) {
                showError('Click limit must be a positive number');
                return;
            }
            payload.clickLimit = limit;
        }

        const response = await fetch('/api/shorten', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to shorten URL');
        }

        const link = await response.json();
        currentShortId = link.shortId;
        displayResult(link);
        loadLinks();
        updateStatistics();
    } catch (error) {
        showError(error.message || 'Error creating short link');
    } finally {
        showLoading(false);
    }
}

function isValidUrl(string) {
    try {
        const url = new URL(string);
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch (_) {
        return false;
    }
}

// ===== Display Result =====
function displayResult(link) {
    shortenedLink.textContent = link.shortUrl;
    resultCard.classList.remove('hidden');
    urlInput.value = '';
    customId.value = '';
}

// ===== Copy to Clipboard =====
async function copyToClipboard() {
    const text = shortenedLink.textContent;
    try {
        await navigator.clipboard.writeText(text);
        showToast('Copied to clipboard!');
    } catch (err) {
        // Fallback for older browsers
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        showToast('Copied to clipboard!');
    }
}

// ===== QR Code =====
function generateQRCode() {
    const shortUrl = shortenedLink.textContent;
    qrCode.innerHTML = '';
    
    new QRCode(qrCode, {
        text: shortUrl,
        width: 256,
        height: 256,
        colorDark: '#000000',
        colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.H
    });

    qrModal.classList.remove('hidden');
}

function downloadQRCode() {
    const canvas = qrCode.querySelector('canvas');
    if (canvas) {
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png');
        link.download = `${currentShortId}-qr.png`;
        link.click();
        showToast('QR Code downloaded!');
    }
}

function closeQRModal() {
    qrModal.classList.add('hidden');
}

// ===== Analytics =====
async function showAnalytics() {
    try {
        const response = await fetch(`/api/links/${currentShortId}/analytics`);
        if (response.ok) {
            const analytics = await response.json();
            displayAnalytics(analytics);
            analyticsModal.classList.remove('hidden');
        }
    } catch (error) {
        console.error('Error loading analytics:', error);
    }
}

function displayAnalytics(data) {
    const lastAccessed = data.lastAccessed || data.lastClickAt
        ? formatDateTime(data.lastAccessed || data.lastClickAt)
        : 'Never';
    
    const createdDate = formatDateTime(data.createdAt);
    const limitDisplay = data.clickLimit ? `${data.clicks} / ${data.clickLimit}` : 'Unlimited';
    const limitStatus = data.clickLimit ? (data.clicks >= data.clickLimit ? '🔴 Expired' : `🟢 Active`) : '🟢 Active';
    const linkStatus = data.status === 'active' ? '🟢 Active' : '🔴 Disabled';

    analyticsContent.innerHTML = `
        <div class="analytics-grid">
            <div class="analytics-item">
                <h4>Short ID</h4>
                <p class="analytics-value">${data.shortId}</p>
            </div>
            <div class="analytics-item">
                <h4>Link Status</h4>
                <p class="analytics-value">${linkStatus}</p>
            </div>
            <div class="analytics-item">
                <h4>Total Clicks</h4>
                <p class="analytics-value">${limitDisplay}</p>
            </div>
            <div class="analytics-item">
                <h4>Expiry Status</h4>
                <p class="analytics-value">${limitStatus}</p>
            </div>
            <div class="analytics-item">
                <h4>Created</h4>
                <p class="analytics-value">${createdDate}</p>
            </div>
            <div class="analytics-item">
                <h4>Last Accessed</h4>
                <p class="analytics-value">${lastAccessed}</p>
            </div>
            <div class="analytics-item full-width">
                <h4>Original URL</h4>
                <p class="analytics-url">${data.originalUrl}</p>
            </div>
        </div>
    `;
}

function closeAnalyticsModal() {
    analyticsModal.classList.add('hidden');
}

// ===== Load All Links =====
async function loadLinks() {
    try {
        const response = await fetch('/api/links');
        if (response.ok) {
            allLinks = await response.json();
            filterAndSortLinks();
        }
    } catch (error) {
        console.error('Error loading links:', error);
    }
}

// ===== Filter and Sort Links =====
function filterAndSortLinks() {
    const searchTerm = searchInput.value.toLowerCase();
    const categoryTerm = categoryFilter.value;
    const sortOption = sortBy.value;

    let filtered = allLinks.filter(link => {
        const matchesSearch = link.originalUrl.toLowerCase().includes(searchTerm) ||
                            link.shortId.toLowerCase().includes(searchTerm);
        const matchesCategory = categoryTerm === 'all' || link.category === categoryTerm;
        return matchesSearch && matchesCategory;
    });

    // Sort
    switch (sortOption) {
        case 'latest':
            filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            break;
        case 'oldest':
            filtered.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
            break;
        case 'popular':
            filtered.sort((a, b) => b.clicks - a.clicks);
            break;
        case 'least':
            filtered.sort((a, b) => a.clicks - b.clicks);
            break;
    }

    displayLinks(filtered);
    
    if (filtered.length === 0 && (searchTerm || categoryTerm !== 'all')) {
        noResults.classList.remove('hidden');
    } else {
        noResults.classList.add('hidden');
    }
}

// ===== Display Links =====
function displayLinks(links) {
    linksTable.innerHTML = '';
    cardsGrid.innerHTML = '';

    if (links.length === 0) {
        linksTable.innerHTML = `
            <tr class="empty-row">
                <td colspan="7" class="empty-state">
                    <p>No links yet. Create your first short link above!</p>
                </td>
            </tr>
        `;
        return;
    }

    const categoryEmojis = {
        general: '📋',
        social: '👥',
        marketing: '📢',
        business: '💼',
        personal: '👤'
    };

    links.forEach(link => {
        const catEmoji = categoryEmojis[link.category] || '📋';
        const date = formatDate(link.createdAt);
        const lastAccessed = link.lastAccessed || link.lastClickAt ? formatDate(link.lastAccessed || link.lastClickAt) : '—';
        const limitDisplay = link.clickLimit ? `${link.clicks}/${link.clickLimit}` : 'Unlimited';
        const isExpired = link.clickLimit && link.clicks >= link.clickLimit;
        const statusIcon = link.status === 'active' ? '🟢' : '🔴';
        const statusText = link.status === 'active' ? 'Active' : 'Disabled';
        
        // Table row
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>
                <span style="cursor: pointer; font-size: 1.2rem;" title="Click to toggle" onclick="toggleLinkStatus('${link.shortId}')">
                    ${statusIcon}
                </span>
            </td>
            <td>
                <span>${catEmoji} ${link.category}</span>
            </td>
            <td>
                <code>${link.shortId}</code>
            </td>
            <td>
                <a href="${link.originalUrl}" target="_blank" title="${link.originalUrl}">
                    ${truncateUrl(link.originalUrl, 40)}
                </a>
            </td>
            <td>
                <strong style="color: var(--primary-color);">${link.clicks}</strong>
            </td>
            <td>
                <strong style="color: ${isExpired ? '#ef4444' : '#10b981'};">${limitDisplay}</strong>
            </td>
            <td>${date}</td>
            <td>${lastAccessed}</td>
            <td>
                <div class="action-buttons" style="display: flex; gap: 0.5rem;">
                    <button class="btn btn-icon btn-copy" onclick="openEditModal('${link.shortId}')" title="Edit">✏️</button>
                    <button class="btn btn-icon btn-copy" onclick="copyShortUrl('${link.shortUrl}')" title="Copy">📋</button>
                    <button class="btn btn-icon btn-delete" onclick="deleteLink('${link.shortId}')" title="Delete">🗑️</button>
                </div>
            </td>
        `;
        linksTable.appendChild(row);

        // Card for mobile
        const card = document.createElement('div');
        card.className = 'link-card';
        card.innerHTML = `
            <div class="card-header">
                <div>
                    <p class="card-title">${link.shortId}</p>
                    <p class="card-subtitle">${catEmoji} ${link.category} • ${date}</p>
                </div>
                <button class="btn btn-icon btn-delete" onclick="deleteLink('${link.shortId}')" title="Delete">🗑️</button>
            </div>
            <div class="card-body">
                <div style="margin-bottom: 1rem; padding-bottom: 1rem; border-bottom: 1px solid #e0e0e0;">
                    <p style="margin: 0 0 0.5rem 0; font-size: 0.85rem; color: var(--text-secondary); font-weight: 600;">Status:</p>
                    <button class="btn btn-secondary" onclick="toggleLinkStatus('${link.shortId}')" style="width: 100%; text-align: center;">
                        ${statusIcon} ${statusText}
                    </button>
                </div>
                <p style="margin-bottom: 0.5rem; font-size: 0.85rem; color: var(--text-secondary); font-weight: 600;">Original URL:</p>
                <a href="${link.originalUrl}" target="_blank" style="word-break: break-all;">
                    ${truncateUrl(link.originalUrl, 50)}
                </a>
                <div class="card-stat" style="margin-top: 1rem;">
                    <span class="card-stat-label">📈 Clicks:</span>
                    <span class="card-stat-value">${link.clicks}</span>
                </div>
                <div class="card-stat">
                    <span class="card-stat-label">⏳ Limit:</span>
                    <span class="card-stat-value" style="color: ${isExpired ? '#ef4444' : '#10b981'};">${limitDisplay}</span>
                </div>
                <div class="card-stat">
                    <span class="card-stat-label">⏱️ Last Accessed:</span>
                    <span class="card-stat-value">${lastAccessed}</span>
                </div>
            </div>
            <div class="card-footer">
                <button class="btn btn-secondary" onclick="copyShortUrl('${link.shortUrl}')">📋 Copy</button>
            </div>
        `;
        cardsGrid.appendChild(card);
    });
}

function truncateUrl(url, length) {
    if (url.length > length) {
        return url.substring(0, length) + '...';
    }
    return url;
}

function formatDate(isoDateString) {
    const date = new Date(isoDateString);
    return date.toLocaleDateString('en-US', { 
        day: 'numeric', 
        month: 'short', 
        year: 'numeric' 
    });
}

function formatDateTime(isoDateString) {
    const date = new Date(isoDateString);
    return date.toLocaleDateString('en-US', { 
        day: 'numeric', 
        month: 'short', 
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function copyShortUrl(shortUrl) {
    shortenedLink.textContent = shortUrl;
    copyToClipboard();
}

// ===== Delete Link =====
async function deleteLink(shortId) {
    if (!confirm('Are you sure you want to delete this link?')) {
        return;
    }

    try {
        const response = await fetch(`/api/links/${shortId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            loadLinks();
            updateStatistics();
            showToast('Link deleted successfully');
        } else {
            showError('Failed to delete link');
        }
    } catch (error) {
        console.error('Error deleting link:', error);
        showError('Error deleting link');
    }
}

// ===== Toggle Link Status =====
async function toggleLinkStatus(shortId) {
    try {
        const response = await fetch(`/api/links/${shortId}/status`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (response.ok) {
            const result = await response.json();
            loadLinks();
            const statusText = result.status === 'active' ? 'activated' : 'disabled';
            showToast(`Link ${statusText} successfully`);
        } else {
            showError('Failed to toggle link status');
        }
    } catch (error) {
        console.error('Error toggling link status:', error);
        showError('Error toggling link status');
    }
}

// ===== Update Statistics =====
async function updateStatistics() {
    try {
        const response = await fetch('/api/stats');
        if (response.ok) {
            const stats = await response.json();
            
            totalLinksEl.textContent = stats.totalLinks;
            totalClicksEl.textContent = stats.totalClicks;
            avgClicksEl.textContent = stats.avgClicks;
            mostClickedIdEl.textContent = stats.mostClicked 
                ? stats.mostClicked.shortId + ' (' + stats.mostClicked.clicks + ')'
                : '—';

            // Update charts
            updateCharts(stats);
        }
    } catch (error) {
        console.error('Error loading statistics:', error);
    }
}

// ===== Charts =====
function updateCharts(stats) {
    // Category Chart
    const categoryCtx = document.getElementById('categoryChart');
    if (categoryCtx) {
        if (categoryChart) {
            categoryChart.destroy();
        }

        const categories = Object.keys(stats.categories);
        const counts = Object.values(stats.categories);
        const colors = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981'];

        categoryChart = new Chart(categoryCtx, {
            type: 'doughnut',
            data: {
                labels: categories,
                datasets: [{
                    data: counts,
                    backgroundColor: colors.slice(0, categories.length)
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
    }

    // Top Links Chart
    const topLinksCtx = document.getElementById('topLinksChart');
    if (topLinksCtx && stats.topLinks.length > 0) {
        if (topLinksChart) {
            topLinksChart.destroy();
        }

        const labels = stats.topLinks.map(link => link.shortId);
        const clicks = stats.topLinks.map(link => link.clicks);

        topLinksChart = new Chart(topLinksCtx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Clicks',
                    data: clicks,
                    backgroundColor: '#6366f1',
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                indexAxis: 'y',
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    x: {
                        beginAtZero: true
                    }
                }
            }
        });
    }
}

// ===== Edit Link Modal =====
async function openEditModal(shortId) {
    try {
        const response = await fetch(`/api/links/${shortId}/analytics`);
        if (response.ok) {
            const link = await response.json();
            editShortId.value = link.shortId;
            editOriginalUrl.value = link.originalUrl;
            editCategory.value = link.category || 'general';
            editClickLimit.value = link.clickLimit || '';
            editError.classList.add('hidden');
            editModal.classList.remove('hidden');
        } else {
            showError('Failed to load link details');
        }
    } catch (error) {
        console.error('Error loading link:', error);
        showError('Error loading link details');
    }
}

function closeEditModal() {
    editModal.classList.add('hidden');
    editError.classList.add('hidden');
}

async function saveEditChanges() {
    const shortId = editShortId.value;
    const originalUrl = editOriginalUrl.value.trim();
    const categoryValue = editCategory.value;
    const clickLimitValue = editClickLimit.value.trim();

    if (!originalUrl) {
        showEditError('Please enter a URL');
        return;
    }

    if (!isValidUrl(originalUrl)) {
        showEditError('Please enter a valid URL (e.g., https://example.com)');
        return;
    }

    try {
        const payload = {
            originalUrl: originalUrl,
            category: categoryValue
        };

        if (clickLimitValue) {
            const limit = parseInt(clickLimitValue);
            if (isNaN(limit) || limit < 1) {
                showEditError('Click limit must be a positive number');
                return;
            }
            payload.clickLimit = limit;
        } else {
            payload.clickLimit = null;
        }

        const response = await fetch(`/api/links/${shortId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            loadLinks();
            updateStatistics();
            closeEditModal();
            showToast('Link updated successfully');
        } else {
            const error = await response.json();
            showEditError(error.error || 'Failed to update link');
        }
    } catch (error) {
        console.error('Error updating link:', error);
        showEditError('Error updating link');
    }
}

function showEditError(message) {
    editError.textContent = message;
    editError.classList.remove('hidden');
}

// ===== Utility Functions =====
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
}

function hideError() {
    errorMessage.classList.add('hidden');
}

function hideResult() {
    resultCard.classList.add('hidden');
    currentShortId = null;
}

function resetForm() {
    urlInput.value = '';
    customId.value = '';
    category.value = 'general';
    clickLimit.value = '';
    hideResult();
    hideError();
    urlInput.focus();
}

function showLoading(isLoading) {
    const btnText = shortenBtn.querySelector('.btn-text');
    const btnLoader = shortenBtn.querySelector('.btn-loader');
    shortenBtn.disabled = isLoading;

    if (isLoading) {
        btnText.classList.add('hidden');
        btnLoader.classList.remove('hidden');
    } else {
        btnText.classList.remove('hidden');
        btnLoader.classList.add('hidden');
    }
}

function showToast(message) {
    copyToast.textContent = '✓ ' + message;
    copyToast.classList.remove('hidden');
    
    setTimeout(() => {
        copyToast.classList.add('hidden');
    }, 2000);
}

// ===== Initialize =====
document.addEventListener('DOMContentLoaded', () => {
    loadLinks();
    updateStatistics();
    urlInput.focus();
});

// Modal close on outside click
qrModal.addEventListener('click', (e) => {
    if (e.target === qrModal) {
        closeQRModal();
    }
});

analyticsModal.addEventListener('click', (e) => {
    if (e.target === analyticsModal) {
        closeAnalyticsModal();
    }
});

// Auto-refresh statistics every 30 seconds
setInterval(() => {
    updateStatistics();
}, 30000);
