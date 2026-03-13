# Link Management & Analytics Platform

This repository contains a full-stack URL shortening and analytics application built with Node.js, Express, MongoDB, and vanilla JavaScript. It has been structured as a production-ready SaaS-style project suitable for deployment and portfolio inclusion.

## Features

* User authentication with JWT and bcrypt password hashing
* URL shortening with editable settings (click limit, expiry date, status)
* Click tracking and analytics stored on each link
* Dashboard with Chart.js visualizations and QR code generation
* Copy-to-clipboard, search/filter (pending implementation), and export endpoints
* Responsive glassmorphism UI with dark mode support ready to extend
* Project organization separated into `backend`, `frontend`, and `database` folders

## Getting Started

### Prerequisites

* Node.js 16+
* MongoDB instance (local or hosted)

### Installation

```bash
cd link-platform/backend
npm install
```

### Environment Variables

Create a `.env` file in `backend` with:

```
MONGODB_URI=mongodb://localhost:27017/link-platform
JWT_SECRET=your-secret-key
```

### Running Locally

```bash
npm start
```

### Frontend

Serve the `frontend` directory as static files (e.g. via Express or a simple HTTP server).

### Deployment

The backend is compatible with Render, Railway, or Vercel. Ensure environment variables are set on the platform.

## Project Structure

```
link-platform
│
├── backend
│   ├── controllers
│   ├── models
│   ├── routes
│   └── server.js
│
├── frontend
│   ├── pages
│   ├── components
│   ├── css
│   └── js
│
└── README.md
```

## Resume Description Example

Developed a full-stack URL management platform enabling users to create, track, and control shortened links with advanced analytics, QR code generation, expiry controls, and interactive dashboards. Implemented secure authentication, real-time analytics visualization, and responsive UI using Node.js, Express, JavaScript, and Chart.js.
