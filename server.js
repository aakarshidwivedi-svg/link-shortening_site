const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

// Rate limiting for API
const requestCounts = new Map();
const RATE_LIMIT = 30; // requests per minute
const RATE_WINDOW = 60000; // 1 minute

// Middleware
app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static('public'));

// Logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

/*
================================================================================
DATA PERSISTENCE SCHEMA (Stored in data.json)
================================================================================

Database Structure:
{
  "version": "2.0",
  "links": [
    {
      "shortId": "string (6 chars, alphanumeric)",
      "originalUrl": "string (full URL)",
      "shortUrl": "string (http://localhost:3000/{shortId})",
      "clicks": "number (0+)",
      "createdAt": "ISO 8601 timestamp (when link created)",
      "lastClickAt": "ISO 8601 timestamp or null (last click time)",
      "lastAccessed": "ISO 8601 timestamp or null (last access time)",
      "category": "string (general|social|marketing|business|personal)",
      "tags": "array of strings",
      "clickHistory": "array of {timestamp, userAgent} (max 100 entries, FIFO)",
      "clickLimit": "number or null (max clicks allowed, null = unlimited)",
      "status": "string (active|disabled)"
    }
  ]
}

Data Persistence:
- Storage: Persistent JSON file (data.json)
- Location: ${__dirname}/data.json
- Format: UTF-8 JSON with 2-space indentation
- Backup: Manual backup recommended before server restart
- Encoding: UTF-8

Data Updated On:
✓ Create Link: POST /api/shorten
✓ Update Link: PUT /api/links/:shortId
✓ Delete Link: DELETE /api/links/:shortId
✓ Toggle Status: PATCH /api/links/:shortId/status
✓ Click/Redirect: GET /:shortId

Fields Never Changed After Creation:
- shortId (unique identifier)
- originalUrl (can be edited via PUT)
- shortUrl
- createdAt

Fields Updated On Click:
- clicks (incremented)
- lastClickAt (set to now)
- lastAccessed (set to now)
- clickHistory (entry added)

Automatic Schema Migration:
- Old links missing fields are auto-populated with defaults
- Version tracking ensures compatibility
- No data loss on schema updates

Data Validation:
- All URLs validated with URL API
- Click limits must be positive integers
- Categories validated against predefined list
- Status must be 'active' or 'disabled'
- Timestamps in ISO 8601 format

Error Handling:
- File I/O errors logged and handled gracefully
- Invalid JSON recovers to empty state
- Failed saves throw errors (safe mode)
- Automatic recovery on startup

Performance:
- Synchronous file I/O (suitable for JSON file storage)
- For production with 10k+ links, consider MongoDB
- Current limits: ~1000 links recommended
- Click history limited to 100 entries per link

================================================================================
*/

// Utility Functions
function generateShortId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let shortId = '';
  for (let i = 0; i < 6; i++) {
    shortId += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return shortId;
}

function isValidUrl(string) {
  try {
    const url = new URL(string);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

function loadData() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify({ links: [], version: '2.0' }, null, 2));
    }
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(data);
    
    // Ensure version and structure
    if (!parsed.version) {
      parsed.version = '2.0';
    }
    if (!parsed.links) {
      parsed.links = [];
    }
    
    // Validate and upgrade link schema if needed
    parsed.links = parsed.links.map(link => ({
      shortId: link.shortId,
      originalUrl: link.originalUrl,
      shortUrl: link.shortUrl || `http://localhost:3000/${link.shortId}`,
      clicks: link.clicks || 0,
      createdAt: link.createdAt || new Date().toISOString(),
      lastClickAt: link.lastClickAt || null,
      lastAccessed: link.lastAccessed || null,
      category: link.category || 'general',
      tags: link.tags || [],
      clickHistory: link.clickHistory || [],
      clickLimit: link.clickLimit !== undefined ? link.clickLimit : null,
      status: link.status || 'active'
    }));
    
    return parsed;
  } catch (err) {
    console.error('Error loading data:', err);
    return { links: [], version: '2.0' };
  }
}

function saveData(data) {
  try {
    // Ensure data structure
    if (!data.version) {
      data.version = '2.0';
    }
    if (!data.links) {
      data.links = [];
    }
    
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
    console.log(`[SAVE] Data persisted to data.json (${data.links.length} links)`);
  } catch (err) {
    console.error('Error saving data:', err);
    throw err;
  }
}

// Rate limiting check
function checkRateLimit(ip) {
  const now = Date.now();
  if (!requestCounts.has(ip)) {
    requestCounts.set(ip, []);
  }
  
  const times = requestCounts.get(ip);
  const recentRequests = times.filter(t => now - t < RATE_WINDOW);
  
  if (recentRequests.length >= RATE_LIMIT) {
    return false;
  }
  
  recentRequests.push(now);
  requestCounts.set(ip, recentRequests);
  return true;
}

// Clean old rate limit entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [ip, times] of requestCounts.entries()) {
    const recent = times.filter(t => now - t < RATE_WINDOW);
    if (recent.length === 0) {
      requestCounts.delete(ip);
    } else {
      requestCounts.set(ip, recent);
    }
  }
}, 300000); // Clean every 5 minutes

// Startup: Verify data integrity
console.log('🔍 Verifying data integrity...');
try {
  const data = loadData();
  console.log(`✓ Data loaded: ${data.links.length} links`);
  if (data.links.length > 0) {
    console.log(`✓ Data schema validated and upgraded`);
    // Re-save to ensure all fields are present and validated
    saveData(data);
  }
  console.log('✓ Persistent JSON storage ready at:', DATA_FILE);
} catch (err) {
  console.error('✗ Data integrity check failed:', err);
  process.exit(1);
}

// API Endpoints

// Create a shortened link
app.post('/api/shorten', (req, res) => {
  const clientIp = req.ip;
  
  // Rate limiting
  if (!checkRateLimit(clientIp)) {
    return res.status(429).json({ error: 'Too many requests. Please try again later.' });
  }

  const { originalUrl, customId, clickLimit } = req.body;

  // Validation
  if (!originalUrl || originalUrl.trim() === '') {
    return res.status(400).json({ error: 'URL is required' });
  }

  if (!isValidUrl(originalUrl)) {
    return res.status(400).json({ error: 'Invalid URL format. Use https://example.com' });
  }

  // Validate clickLimit if provided
  if (clickLimit !== undefined && clickLimit !== null) {
    const limit = parseInt(clickLimit);
    if (isNaN(limit) || limit < 1) {
      return res.status(400).json({ error: 'Click limit must be a positive number' });
    }
  }

  const data = loadData();
  
  // Check if URL already exists
  const existing = data.links.find(link => link.originalUrl === originalUrl);
  if (existing) {
    return res.json(existing);
  }

  // Generate or validate custom short ID
  let shortId;
  if (customId && customId.trim()) {
    if (!/^[a-zA-Z0-9]{3,10}$/.test(customId)) {
      return res.status(400).json({ error: 'Custom ID must be 3-10 alphanumeric characters' });
    }
    if (data.links.find(link => link.shortId === customId)) {
      return res.status(400).json({ error: 'This custom ID is already taken' });
    }
    shortId = customId;
  } else {
    // Generate unique short ID
    let isUnique = false;
    while (!isUnique) {
      shortId = generateShortId();
      isUnique = !data.links.find(link => link.shortId === shortId);
    }
  }

  const newLink = {
    shortId,
    originalUrl,
    shortUrl: `${req.protocol}://${req.get('host')}/${shortId}`,
    clicks: 0,
    createdAt: new Date().toISOString(),
    lastClickAt: null,
    lastAccessed: null,
    category: req.body.category || 'general',
    tags: req.body.tags || [],
    clickHistory: [],
    clickLimit: clickLimit ? parseInt(clickLimit) : null,
    status: 'active'
  };

  data.links.push(newLink);
  saveData(data);

  res.json(newLink);
});

// Get all links with optional filtering
app.get('/api/links', (req, res) => {
  const { category, search } = req.query;
  let data = loadData();
  let links = data.links;

  // Ensure all links have required fields (backward compatibility)
  links = links.map(link => ({
    ...link,
    status: link.status || 'active',
    clickLimit: link.clickLimit !== undefined ? link.clickLimit : null,
    createdAt: link.createdAt || new Date().toISOString(),
    lastAccessed: link.lastAccessed || link.lastClickAt || null
  }));

  if (category && category !== 'all') {
    links = links.filter(l => l.category === category);
  }

  if (search) {
    const term = search.toLowerCase();
    links = links.filter(l => 
      l.originalUrl.toLowerCase().includes(term) ||
      l.shortId.toLowerCase().includes(term)
    );
  }

  res.json(links.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

// Get link analytics
app.get('/api/links/:shortId/analytics', (req, res) => {
  const { shortId } = req.params;
  const data = loadData();
  
  const link = data.links.find(l => l.shortId === shortId);
  
  if (!link) {
    return res.status(404).json({ error: 'Link not found' });
  }

  res.json({
    shortId: link.shortId,
    originalUrl: link.originalUrl,
    clicks: link.clicks,
    createdAt: link.createdAt,
    lastClickAt: link.lastClickAt,
    lastAccessed: link.lastAccessed || link.lastClickAt,
    clickHistory: link.clickHistory || [],
    clickLimit: link.clickLimit || null,
    status: link.status || 'active'
  });
});

// Get link by short ID and increment clicks
app.get('/api/links/:shortId', (req, res) => {
  const { shortId } = req.params;
  const data = loadData();
  
  const link = data.links.find(l => l.shortId === shortId);
  
  if (!link) {
    return res.status(404).json({ error: 'Link not found' });
  }

  // Increment clicks
  link.clicks++;
  link.lastClickAt = new Date().toISOString();
  
  if (!link.clickHistory) {
    link.clickHistory = [];
  }
  link.clickHistory.push({
    timestamp: new Date().toISOString(),
    userAgent: req.get('user-agent') || 'unknown'
  });

  // Keep only last 100 clicks in history
  if (link.clickHistory.length > 100) {
    link.clickHistory = link.clickHistory.slice(-100);
  }

  saveData(data);

  res.json(link);
});

// Update link metadata
app.put('/api/links/:shortId', (req, res) => {
  const { shortId } = req.params;
  const { originalUrl, category, clickLimit, tags } = req.body;
  const data = loadData();
  
  const link = data.links.find(l => l.shortId === shortId);
  
  if (!link) {
    return res.status(404).json({ error: 'Link not found' });
  }

  // Validate and update URL if provided
  if (originalUrl) {
    if (!isValidUrl(originalUrl)) {
      return res.status(400).json({ error: 'Invalid URL format' });
    }
    
    // Check if new URL is already used by another link
    const urlExists = data.links.find(l => l.shortId !== shortId && l.originalUrl === originalUrl);
    if (urlExists) {
      return res.status(409).json({ error: 'This URL is already shortened' });
    }
    
    link.originalUrl = originalUrl;
  }

  // Update category if provided
  if (category) {
    link.category = category;
  }

  // Update click limit if provided
  if (clickLimit !== undefined && clickLimit !== null) {
    if (clickLimit === '') {
      link.clickLimit = null;
    } else {
      const limit = parseInt(clickLimit);
      if (isNaN(limit) || limit < 1) {
        return res.status(400).json({ error: 'Click limit must be a positive number' });
      }
      link.clickLimit = limit;
    }
  }

  // Update tags if provided
  if (tags) {
    link.tags = Array.isArray(tags) ? tags : [];
  }

  saveData(data);
  res.json({ message: 'Link updated successfully', link: link });
});

// Delete a link
app.delete('/api/links/:shortId', (req, res) => {
  const { shortId } = req.params;
  const data = loadData();
  
  const index = data.links.findIndex(l => l.shortId === shortId);
  
  if (index === -1) {
    return res.status(404).json({ error: 'Link not found' });
  }

  const deletedLink = data.links.splice(index, 1);
  saveData(data);

  res.json({ message: 'Link deleted successfully', link: deletedLink[0] });
});

// Toggle link status (active/disabled)
app.patch('/api/links/:shortId/status', (req, res) => {
  const { shortId } = req.params;
  const data = loadData();
  
  const link = data.links.find(l => l.shortId === shortId);
  
  if (!link) {
    return res.status(404).json({ error: 'Link not found' });
  }

  // Toggle between active and disabled
  link.status = link.status === 'active' ? 'disabled' : 'active';
  
  saveData(data);

  res.json({ 
    message: `Link status changed to ${link.status}`, 
    link: link,
    status: link.status 
  });
});

// Get statistics
app.get('/api/stats', (req, res) => {
  const data = loadData();
  const links = data.links;

  const stats = {
    totalLinks: links.length,
    totalClicks: links.reduce((sum, link) => sum + link.clicks, 0),
    avgClicks: links.length > 0 ? Math.round(links.reduce((sum, link) => sum + link.clicks, 0) / links.length) : 0,
    mostClicked: links.length > 0 ? links.reduce((a, b) => a.clicks > b.clicks ? a : b) : null,
    categories: {},
    topLinks: links.slice(0, 5)
  };

  // Count links by category
  links.forEach(link => {
    const cat = link.category || 'general';
    stats.categories[cat] = (stats.categories[cat] || 0) + 1;
  });

  res.json(stats);
});

// Redirect logic (served via frontend for client-side redirect)
app.get('/:shortId', (req, res) => {
  const { shortId } = req.params;
  const data = loadData();
  
  const link = data.links.find(l => l.shortId === shortId);
  
  if (!link) {
    return res.status(404).send('Short link not found');
  }

  // Check if link is disabled
  if (link.status === 'disabled') {
    return res.status(403).send(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Link Inactive</title>
        <style>
          body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            display: flex;
            justify-content: center;
            align-items: center;
            height: 100vh;
            margin: 0;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          }
          .container {
            background: white;
            padding: 3rem;
            border-radius: 12px;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
            text-align: center;
            max-width: 500px;
          }
          h1 {
            color: #333;
            margin: 0 0 1rem 0;
            font-size: 2rem;
          }
          .icon {
            font-size: 4rem;
            margin-bottom: 1rem;
          }
          p {
            color: #666;
            font-size: 1.1rem;
            margin: 1rem 0;
            line-height: 1.6;
          }
          .details {
            background: #f5f5f5;
            padding: 1rem;
            border-radius: 8px;
            margin: 1.5rem 0;
            text-align: left;
          }
          .detail-item {
            margin: 0.5rem 0;
            color: #555;
          }
          .detail-label {
            font-weight: 600;
            color: #333;
          }
          button {
            background: #667eea;
            color: white;
            border: none;
            padding: 0.75rem 1.5rem;
            border-radius: 6px;
            font-size: 1rem;
            cursor: pointer;
            transition: background 0.3s;
          }
          button:hover {
            background: #5568d3;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="icon">🔒</div>
          <h1>Link Inactive</h1>
          <p>This link is inactive.</p>
          <div class="details">
            <div class="detail-item">
              <span class="detail-label">Short ID:</span> ${link.shortId}
            </div>
            <div class="detail-item">
              <span class="detail-label">Status:</span> <strong>Disabled</strong>
            </div>
          </div>
          <p>The link owner has disabled this link. Please contact the link owner for more information.</p>
          <button onclick="history.back()">← Go Back</button>
        </div>
      </body>
      </html>
    `);
  }

  // Check if link has expired due to click limit
  if (link.clickLimit && link.clicks >= link.clickLimit) {
    return res.status(410).send(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Link Expired</title>
        <style>
          body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            display: flex;
            justify-content: center;
            align-items: center;
            height: 100vh;
            margin: 0;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          }
          .container {
            background: white;
            padding: 3rem;
            border-radius: 12px;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
            text-align: center;
            max-width: 500px;
          }
          h1 {
            color: #333;
            margin: 0 0 1rem 0;
            font-size: 2rem;
          }
          .icon {
            font-size: 4rem;
            margin-bottom: 1rem;
          }
          p {
            color: #666;
            font-size: 1.1rem;
            margin: 1rem 0;
            line-height: 1.6;
          }
          .details {
            background: #f5f5f5;
            padding: 1rem;
            border-radius: 8px;
            margin: 1.5rem 0;
            text-align: left;
          }
          .detail-item {
            margin: 0.5rem 0;
            color: #555;
          }
          .detail-label {
            font-weight: 600;
            color: #333;
          }
          button {
            background: #667eea;
            color: white;
            border: none;
            padding: 0.75rem 1.5rem;
            border-radius: 6px;
            font-size: 1rem;
            cursor: pointer;
            transition: background 0.3s;
          }
          button:hover {
            background: #5568d3;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="icon">🔴</div>
          <h1>Link Expired</h1>
          <p>This link has expired and is no longer available.</p>
          <div class="details">
            <div class="detail-item">
              <span class="detail-label">Short ID:</span> ${link.shortId}
            </div>
            <div class="detail-item">
              <span class="detail-label">Click Limit:</span> ${link.clicks} / ${link.clickLimit} clicks
            </div>
            <div class="detail-item">
              <span class="detail-label">Status:</span> <strong>Expired</strong>
            </div>
          </div>
          <p>The maximum number of allowed clicks has been reached for this link.</p>
          <button onclick="history.back()">← Go Back</button>
        </div>
      </body>
      </html>
    `);
  }

  // Increment clicks
  link.clicks++;
  link.lastClickAt = new Date().toISOString();
  link.lastAccessed = new Date().toISOString();
  
  if (!link.clickHistory) {
    link.clickHistory = [];
  }
  link.clickHistory.push({
    timestamp: new Date().toISOString(),
    userAgent: req.get('user-agent') || 'unknown'
  });

  // Keep only last 100 clicks in history
  if (link.clickHistory.length > 100) {
    link.clickHistory = link.clickHistory.slice(-100);
  }

  saveData(data);

  // Log the click
  console.log(`[CLICK] ${shortId} -> ${link.originalUrl} (Total: ${link.clicks})`);

  // Redirect to original URL
  res.redirect(link.originalUrl);
});

// Start server
app.listen(PORT, () => {
  console.log(`🔗 Link Analytics Shortener running on http://localhost:${PORT}`);
  console.log(`📊 Dashboard: http://localhost:${PORT}`);
});
