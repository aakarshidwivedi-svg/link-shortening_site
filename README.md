# Link Analytics Shortener

A modern, full-stack URL shortener application with click analytics, built with Node.js, Express, HTML5, CSS3, and JavaScript.

## Features

### Core Features
- ✅ **URL Shortening** - Convert long URLs into short, memorable links
- ✅ **Click Tracking** - Track every click and view detailed analytics
- ✅ **Auto Redirection** - Automatically redirect to original URLs
- ✅ **Dashboard** - View all your shortened links in an organized table
- ✅ **Data Persistence** - All links stored in JSON database (survives page refresh)
- ✅ **Input Validation** - Validates URL format before shortening

### Bonus Features
- 🎉 **Copy to Clipboard** - One-click copying of short links
- 🎉 **QR Code Generator** - Generate QR codes for each short link
- 🎉 **Search & Filter** - Search links and sort by various criteria
- 🎉 **Dark Mode** - Toggle between light and dark themes
- 🎉 **Timestamps** - View when each link was created
- 🎉 **Statistics** - Dashboard statistics showing total links, clicks, and averages
- 🎉 **Responsive Design** - Works perfectly on mobile, tablet, and desktop
- 🎉 **Modern UI** - Beautiful gradient design with smooth animations

## Project Structure

```
event/
├── server.js                 # Express backend server
├── package.json             # Project dependencies
├── data.json                # JSON database for storing links
├── README.md                # This file
└── public/
    ├── index.html           # Main HTML file
    ├── style.css            # Modern CSS styling
    └── script.js            # Frontend JavaScript logic
```

## Installation & Setup

### Prerequisites
- Node.js (v14 or higher)
- npm (comes with Node.js)

### Steps

1. **Navigate to project directory:**
   ```bash
   cd event
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the server:**
   ```bash
   npm start
   ```
   or
   ```bash
   node server.js
   ```

4. **Open in browser:**
   ```
   http://localhost:3000
   ```

## Usage

### Creating a Short Link

1. Enter a valid URL in the input box (e.g., `https://www.example.com/very/long/url`)
2. Click the "Shorten Link" button
3. Your shortened link will appear (e.g., `http://localhost:3000/aBc123`)
4. Click "Copy" to copy to clipboard or generate a QR code

### Tracking Analytics

- View all your links in the dashboard table
- See the number of clicks each link has received
- Click on the original URL to verify it redirects correctly

### Searching & Filtering

- Use the search box to find specific links
- Sort by: Latest, Oldest, Most Clicks, or Least Clicks
- Delete links you no longer need

### Dark Mode

- Click the moon/sun icon in the navigation bar to toggle dark mode
- Your preference is saved for future visits

## API Endpoints

### POST /api/shorten
Create a new shortened link
```json
Request:
{
  "originalUrl": "https://example.com/very/long/url"
}

Response:
{
  "shortId": "aBc123",
  "originalUrl": "https://example.com/very/long/url",
  "shortUrl": "http://localhost:3000/aBc123",
  "clicks": 0,
  "createdAt": "2026-03-09T10:30:00.000Z"
}
```

### GET /api/links
Get all shortened links
```json
Response: Array of link objects
```

### GET /api/links/:shortId
Get a specific link and increment click counter
```json
Response: Link object with updated click count
```

### PUT /api/links/:shortId
Update a link
```json
Request:
{
  "clicks": 5
}
```

### DELETE /api/links/:shortId
Delete a shortened link
```json
Response: Deleted link object
```

### GET /:shortId
Redirect to original URL (increments click counter)

## Data Storage

The application uses a `data.json` file for data persistence. Each link record contains:

```json
{
  "shortId": "aBc123",
  "originalUrl": "https://example.com/very/long/url",
  "shortUrl": "http://localhost:3000/aBc123",
  "clicks": 5,
  "createdAt": "2026-03-09T10:30:00.000Z"
}
```

## Short ID Format

- Length: 6 characters
- Characters: A-Z, a-z, 0-9 (Base62 encoding)
- Example: `aBc123`, `XyZ789`

## Technologies Used

### Backend
- **Node.js** - JavaScript runtime
- **Express.js** - Web application framework
- **body-parser** - HTTP request body parsing
- **cors** - Cross-Origin Resource Sharing

### Frontend
- **HTML5** - Semantic markup
- **CSS3** - Modern styling with CSS Grid, Flexbox, Gradients
- **Vanilla JavaScript** - No frameworks needed
- **QR Code.js** - QR code generation

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)
- Mobile browsers (iOS Safari, Chrome Mobile)

## Performance Optimizations

- Responsive design with mobile-first approach
- Lazy loading of QR codes
- Efficient search and filtering
- Smooth animations and transitions
- Optimized CSS with CSS variables
- Minimal JavaScript (no heavy frameworks)

## Security Considerations

- URL validation before shortening
- Input sanitization
- Protection against empty/invalid inputs
- CORS configuration
- RESTful API design

## Future Enhancements

- User authentication and accounts
- Link expiration dates
- Password protection for links
- Export analytics to CSV
- Custom short link names
- Link geo-analytics (track clicks by location)
- API rate limiting
- Advanced analytics dashboard with charts

## Troubleshooting

### Port 3000 already in use
If port 3000 is in use, modify the PORT variable in `server.js`:
```javascript
const PORT = 3001; // Change to different port
```

### Data not persisting
Ensure the `data.json` file exists and the server has write permissions to the directory.

### QR code not displaying
Make sure you have internet connection to load the QR Code library from CDN.

## License

MIT License - Feel free to use this project for personal or commercial use.

## Support

For issues or questions, check the code comments or review the API endpoints documentation above.

---

**Created:** March 2026
**Version:** 1.0.0
