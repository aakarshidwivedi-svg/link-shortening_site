# Business & Technical Rules
## Link Analytics Shortener

**Document Version:** 1.0  
**Last Updated:** March 9, 2026

---

## 1. URL Shortening Rules

### 1.1 Original URL Validation
- **Protocol Required:** All URLs must include protocol (`http://` or `https://`)
- **Maximum Length:** URLs cannot exceed 2,048 characters
- **Minimum Length:** URLs must be at least 8 characters
- **Invalid Characters:** Must not contain invalid URL characters
- **No Spaces:** URLs must not contain unencoded spaces
- **Format Check:** Must be a valid URL format (checked via regex or URL API)
- **Empty Check:** URL field cannot be empty or null

**Rule Example:**
```
✓ Valid:   https://example.com/path?query=value
✓ Valid:   http://localhost:3000/page
✗ Invalid: example.com (missing protocol)
✗ Invalid: Not a URL
✗ Invalid: ftp://example.com (unsupported protocol)
```

---

### 1.2 Short ID Generation
- **Format:** 6-character alphanumeric strings (A-Z, a-z, 0-9)
- **Total Possible:** 62^6 = 56,800,235,584 unique IDs
- **Generation:** Random selection from available characters
- **Uniqueness:** Must be globally unique across all links
- **Collision Handling:** If ID exists, regenerate automatically
- **Character Set:** Base62 encoding (uppercase, lowercase, numeric)

**Rule Example:**
```
Generated IDs: aBc123, XyZ789, Qwerty, 123456, aaaaaa
Pattern Format: [A-Za-z0-9]{6}
```

---

### 1.3 Custom Short IDs
- **User-Provided IDs:** Users can specify custom short IDs
- **Availability Check:** System must verify ID is not already taken
- **Format Validation:** Must follow same 6-character alphanumeric format
- **Conflict Resolution:** Return 409 error if ID already exists
- **User Notification:** Clear error message when custom ID unavailable

**Rule Example:**
```
✓ Request: { url: "...", customId: "myLink" }
✓ Response: { shortId: "myLink", ... }
✗ Request: { url: "...", customId: "taken" }
✗ Response: Error 409 - Short ID already exists
```

---

## 2. Click Tracking Rules

### 2.1 Click Counting
- **Increment Trigger:** Each redirect to original URL increments clicks
- **Initialization:** New links start with 0 clicks
- **Persistence:** Click count must survive server restarts
- **Accuracy:** Click count should be accurate to ±0 (no approximation)
- **Real-time Update:** Statistics should reflect clicks within 30 seconds

### 2.2 Click History
- **Recording:** Store timestamp of every click
- **User Agent:** Capture browser/device information with each click
- **Limit:** Store maximum 100 most recent clicks per link
- **FIFO Removal:** When limit reached, remove oldest click first
- **Timestamp Format:** ISO 8601 format (UTC timezone)
- **Precision:** Millisecond precision for timestamps

**Rule Example:**
```
Link created: 2026-03-09T10:30:00.000Z, clicks: 0, history: []
Click 1: 2026-03-09T10:35:15.245Z
Click 2: 2026-03-09T10:45:20.102Z
...
Click 100: 2026-03-09T14:20:00.000Z
Click 101: Oldest click removed, new click added
```

### 2.3 Last Click Tracking
- **Update:** `lastClickAt` field updated on every click
- **Initial Value:** `null` if no clicks yet
- **Timezone:** Always UTC
- **Used For:** Calculate "link age" and activity status

---

## 3. Link Management Rules

### 3.1 Link Creation
- **Required Fields:** `originalUrl`, `category` (optional, defaults to "general")
- **Auto-Generated:** `shortId`, `shortUrl`, `createdAt`, `clicks`, `clickHistory`
- **User Inputs:** Original URL, custom ID (if provided), category, tags (if provided)
- **Defaults:** 
  - Category: "general"
  - Clicks: 0
  - Tags: empty array
  - clickHistory: empty array
  - lastClickAt: null

### 3.2 Link Metadata
- **Short URL Format:** `http://localhost:3000/{shortId}` (local) or ngrok URL (public)
- **Cannot Modify:** Short ID once created (immutable)
- **Modifiable:** Category, tags (future enhancement)
- **Read-Only:** createdAt, clicks (updated by system)

### 3.3 Link Deletion
- **Permanent:** Deletion is permanent and irreversible
- **Cascade:** All associated click history deleted with link
- **Verification:** Confirm deletion with user (frontend)
- **Response:** Return deleted link object for confirmation
- **Permission:** No authentication required (public system)

**Rule Example:**
```
DELETE /api/links/aBc123
Response: {
  success: true,
  message: "Link deleted successfully",
  deletedLink: { shortId: "aBc123", ... }
}
```

---

## 4. Category Rules

### 4.1 Predefined Categories
The following categories are available:
- **general** - Default category, miscellaneous links
- **social** - Social media, social networks
- **marketing** - Marketing campaigns, promotional links
- **business** - Business-related, corporate links
- **personal** - Personal use, private links

### 4.2 Category Assignment
- **Required:** Each link must have exactly one category
- **Default:** If not specified, defaults to "general"
- **User Selection:** Users can choose during link creation
- **Modification:** Category can be changed after creation (future feature)
- **Filtering:** Links filterable by category in dashboard
- **Distribution:** Statistics show category breakdown

**Rule Example:**
```
POST /api/shorten
{
  "originalUrl": "https://example.com",
  "category": "marketing"  // Required, defaults to "general"
}
```

### 4.3 Case Sensitivity
- **Storage:** Categories stored in lowercase
- **Comparison:** Case-insensitive matching
- **Display:** Capitalized in UI (General, Social, etc.)

---

## 5. Data Persistence Rules

### 5.1 Storage Location
- **File:** `data.json` in project root
- **Format:** JSON (human-readable)
- **Location:** Must be writable and accessible
- **Backup:** Manual backup recommended

### 5.2 Data Structure
```json
{
  "links": [
    {
      "shortId": "string (6 chars)",
      "originalUrl": "string (URL)",
      "shortUrl": "string (URL)",
      "clicks": "number (≥0)",
      "createdAt": "ISO8601 string",
      "lastClickAt": "ISO8601 string or null",
      "category": "string (enum)",
      "tags": "array of strings",
      "clickHistory": [
        {
          "timestamp": "ISO8601 string",
          "userAgent": "string"
        }
      ]
    }
  ]
}
```

### 5.3 Write Operations
- **Synchronous:** All writes to data.json are synchronous
- **Atomic:** Each operation updates entire file (not partial)
- **Validation:** Data validated before writing
- **Error Handling:** Graceful error on write failure
- **Consistency:** No partial writes allowed

### 5.4 Read Operations
- **On Startup:** Load entire data.json on server start
- **On Request:** In-memory data used for API responses
- **Refresh:** In-memory data reflects latest disk state
- **Caching:** No caching optimization (all data fresh)

---

## 6. API Request/Response Rules

### 6.1 Request Validation
- **Content-Type:** Must be `application/json` (for POST/PUT)
- **Required Fields:** Validated before processing
- **Field Types:** Strict type checking
- **Extra Fields:** Ignored (no error)
- **Empty Body:** Return 400 error

### 6.2 Response Format
**Success Response:**
```json
{
  "success": true,
  "data": { /* response data */ },
  "message": "Success message (optional)"
}
```

**Error Response:**
```json
{
  "success": false,
  "message": "Error description",
  "code": "ERROR_CODE"
}
```

### 6.3 Status Codes
| Code | Meaning | Scenario |
|------|---------|----------|
| 200 | OK | Successful GET/PUT/DELETE |
| 201 | Created | Successful POST (link created) |
| 400 | Bad Request | Invalid input, missing required fields |
| 404 | Not Found | Short ID doesn't exist |
| 409 | Conflict | Custom ID already taken |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Server Error | Unexpected error |

---

## 7. Rate Limiting Rules

### 7.1 Rate Limit Policy
- **Limit:** 30 requests per minute per IP address
- **Scope:** All API endpoints
- **Tracking:** By client IP address
- **Reset:** 1-minute sliding window
- **Persistent:** Resets after 60 seconds

### 7.2 Rate Limit Behavior
- **Counting:** Each HTTP request counts as 1
- **Threshold:** 30th request succeeds, 31st fails
- **Error Code:** 429 (Too Many Requests)
- **Error Message:** Include retry-after time in response
- **Header:** `Retry-After` header indicating seconds until reset

**Rule Example:**
```
Requests 1-30: ✓ Success
Request 31: ✗ Error 429 - Rate limit exceeded. Retry after 60 seconds
```

### 7.3 Rate Limit Key
- **Identifier:** Client IP address from request
- **Forwarded IPs:** Use X-Forwarded-For header if behind proxy
- **Localhost:** May bypass rate limiting (optional)

---

## 8. Redirect Rules

### 8.1 Redirect Behavior
- **Endpoint:** `GET /:shortId`
- **Action:** 
  1. Lookup link by shortId
  2. Increment click counter
  3. Record click timestamp
  4. Record user agent
  5. Redirect to original URL
- **Status Code:** 301 (Moved Permanently) or 302 (Found)
- **Header:** `Location` header contains original URL

### 8.2 Redirect Error Handling
- **Not Found:** Return 404 if shortId doesn't exist
- **Malformed ID:** Return 400 if ID format invalid
- **Message:** "Short link not found" or "Invalid short ID"

**Rule Example:**
```
GET /aBc123
Response: HTTP 302
Location: https://example.com/very/long/url
Header: Click counter incremented
```

---

## 9. Statistics Rules

### 9.1 Global Statistics
**Calculated Fields:**
- **totalLinks:** Count of all active links
- **totalClicks:** Sum of all clicks across all links
- **averageClicks:** totalClicks / totalLinks
- **topLinks:** Top 5 links by click count

**Update Frequency:** Real-time (calculated on request)

### 9.2 Per-Link Analytics
- **clickHistory:** Last 100 clicks with timestamps
- **clickRate:** clicks / days since creation (future)
- **trending:** Increased clicks in last 24h (future)

### 9.3 Chart Data
- **Top Links Chart:** Bar chart showing top 5 links
- **Category Distribution:** Pie chart showing categories
- **Clicks Over Time:** Line chart (future enhancement)

---

## 10. Timezone Rules

### 10.1 Timestamp Format
- **Standard:** ISO 8601 (YYYY-MM-DDTHH:mm:ss.fffZ)
- **Timezone:** Always UTC (Z suffix)
- **Precision:** Milliseconds
- **Example:** `2026-03-09T10:30:45.123Z`

### 10.2 Client Display
- **Storage:** All timestamps in UTC
- **Display:** Convert to local timezone (browser handles)
- **Calculation:** Server uses UTC for all operations

---

## 11. Error Handling Rules

### 11.1 Validation Errors
- **Return Code:** 400 Bad Request
- **Response:** Include specific error message
- **Examples:**
  - "URL is required"
  - "Invalid URL format"
  - "Custom ID already exists"
  - "Short ID not found"

### 11.2 Server Errors
- **Return Code:** 500 Internal Server Error
- **Logging:** Log full error with stack trace
- **Message:** Generic "Internal server error" to client
- **Recovery:** Attempt graceful shutdown or recovery

### 11.3 Error Response Format
```json
{
  "success": false,
  "message": "Error description",
  "code": "ERROR_CODE",
  "details": { /* optional */ }
}
```

---

## 12. Security Rules

### 12.1 Input Sanitization
- **URL Validation:** Check format before storing
- **Length Limits:** Enforce max lengths on all inputs
- **Special Characters:** Allow only valid URL characters
- **XSS Prevention:** No user input directly in DOM

### 12.2 SQL Injection Prevention
- **N/A:** Using JSON file storage (no SQL)

### 12.3 CORS Policy
- **Enabled:** CORS headers included in responses
- **Access-Control-Allow-Origin:** *
- **Access-Control-Allow-Methods:** GET, POST, PUT, DELETE
- **Access-Control-Allow-Headers:** Content-Type

### 12.4 No Authentication
- **Public System:** No login required
- **No Passwords:** No password storage
- **No User Accounts:** MVP version has no accounts
- **Future:** User authentication planned for Phase 2

---

## 13. Browser & Frontend Rules

### 13.1 Supported Browsers
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+
- Mobile browsers (iOS Safari 14+, Android Chrome)

### 13.2 JavaScript Requirements
- **ES6 Support:** ES6+ required
- **Framework:** No frameworks (Vanilla JavaScript)
- **Libraries:** Chart.js, QR Code.js (CDN)
- **Fallback:** Graceful degradation if libraries fail

### 13.3 localStorage Rules
- **Dark Mode:** Persist theme preference
- **Key:** `darkMode` (boolean value)
- **Scope:** Per browser/device
- **Persistence:** Survives page refresh and browser close

### 13.4 DOM Manipulation
- **Method:** Direct DOM manipulation (innerHTML, createElement)
- **Sanitization:** No direct XSS risks on localhost
- **Production:** May need additional sanitization

---

## 14. Mobile Rules

### 14.1 Responsive Breakpoints
| Breakpoint | Width | Device |
|-----------|-------|--------|
| Mobile | < 480px | Phone |
| Tablet | 480px - 768px | Tablet |
| Desktop | ≥ 768px | Desktop |

### 14.2 Touch Interactions
- **Copy Button:** Touch-friendly size (≥44px)
- **Input Fields:** 16px+ minimum font to avoid zoom
- **Buttons:** Adequate spacing between clickable elements
- **Scrolling:** No horizontal scroll except intentional

### 14.3 Mobile Optimizations
- **Table View:** Hide on mobile (use card view)
- **Card View:** Primary on mobile
- **Navigation:** Hamburger menu (future enhancement)
- **Performance:** Lightweight CSS and JS

---

## 15. Development Rules

### 15.1 File Organization
```
event/
├── server.js              # Express server (port 3000)
├── package.json          # Dependencies
├── data.json            # Data storage
├── README.md            # Documentation
├── PRD.md              # Product requirements
├── RULES.md            # This file
└── public/
    ├── index.html       # Frontend markup
    ├── style.css        # CSS styling
    └── script.js        # Frontend logic
```

### 15.2 Port Configuration
- **Development:** Port 3000
- **Production:** Via ngrok tunnel
- **Fallback:** Port configurable in server.js if needed

### 15.3 npm Scripts
```json
{
  "start": "node server.js",
  "dev": "node server.js"
}
```

### 15.4 Dependencies
```json
{
  "express": "^4.18.2",
  "body-parser": "^1.20.0",
  "cors": "^2.8.5"
}
```

---

## 16. Deployment Rules

### 16.1 Server Requirements
- **Runtime:** Node.js v14 or higher
- **Memory:** Minimum 512MB (for MVP)
- **Storage:** Minimum 100MB (for data.json)
- **Network:** HTTP capacity for API requests

### 16.2 Initialization
- **On Start:** Read data.json into memory
- **On Request:** Serve from memory, write changes to disk
- **On Error:** Log error, continue serving (graceful degradation)

### 16.3 Public Access
- **Current:** ngrok tunneling
- **URL:** https://mendaciously-nematocystic-eartha.ngrok-free.app
- **Limitations:** ngrok free tier (sessions timeout, bandwidth limits)
- **Future:** Dedicated server or cloud deployment

---

## 17. Testing Rules

### 17.1 Manual Testing Checklist
- [ ] Create short link with valid URL
- [ ] Redirect to original URL increases click count
- [ ] Copy to clipboard works
- [ ] QR code generates correctly
- [ ] Search filters links correctly
- [ ] Dark mode toggles and persists
- [ ] Dashboard updates statistics
- [ ] Delete link removes it permanently
- [ ] Rate limiting blocks after 30 requests
- [ ] Mobile layout displays correctly

### 17.2 API Testing
- [ ] POST /api/shorten creates link
- [ ] GET /api/links retrieves all links
- [ ] GET /api/links/:id increments clicks
- [ ] DELETE /api/links/:id removes link
- [ ] GET /api/stats returns statistics
- [ ] Invalid requests return 400/404/409
- [ ] Rate limiting returns 429

---

## 18. Known Limitations

### 18.1 Current Version Constraints
- **Single Server:** No horizontal scaling
- **JSON Storage:** Performance degrades above 10K links
- **No Caching:** Every request reads from disk
- **No Backups:** Manual backup required
- **No Encryption:** All data on disk unencrypted
- **No Authentication:** Anyone can create/delete links
- **Click History:** Limited to 100 per link
- **Session:** ngrok session (free tier) has limitations

### 18.2 Scalability Limits
- **Max Links:** ~100K before performance issues
- **Max Concurrent Users:** ~1,000 with current architecture
- **Max QPS:** ~100 requests/second (estimated)
- **Storage:** Limited by disk space and JSON parsing

### 18.3 Future Improvements
- Database migration (PostgreSQL/MongoDB)
- Caching layer (Redis)
- User authentication
- Advanced backup strategy
- Link encryption
- Horizontal scaling

---

## 19. Compliance & Standards

### 19.1 URL Standards
- **RFC 3986:** Uniform Resource Identifier (URI)
- **RFC 3987:** Internationalized Resource Identifiers (IRI)
- **Protocol:** http://, https:// supported

### 19.2 Web Standards
- **HTML5:** Semantic markup compliance
- **CSS3:** Modern CSS features
- **JavaScript:** ES6+ compatibility
- **JSON:** RFC 7158 compliance

### 19.3 Accessibility
- **WCAG 2.1:** Level AA compliance target
- **Keyboard Navigation:** Full keyboard support
- **Screen Readers:** Semantic HTML for accessibility
- **Color Contrast:** 4.5:1 minimum contrast ratio

---

## 20. Change Management

### 20.1 Breaking Changes
- Changes to API endpoint structure
- Changes to data.json format
- Changes to authentication rules
- Removal of features

### 20.2 Non-Breaking Changes
- Adding new optional fields
- Adding new endpoints
- Performance improvements
- Bug fixes
- UI/UX improvements

### 20.3 Versioning
- **Current Version:** 1.0.0
- **Format:** MAJOR.MINOR.PATCH
- **Release:** Tag with version number

---

**End of Document**
