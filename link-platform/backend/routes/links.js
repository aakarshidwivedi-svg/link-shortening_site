const express = require('express');
const router = express.Router();
const { createLink, getLinks, editLink, changeStatus, getAnalytics, redirect } = require('../controllers/links');
const jwt = require('jsonwebtoken');

// simple middleware to verify JWT
function auth(req, res, next) {
  const token = req.headers.authorization && req.headers.authorization.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.id };
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
}

router.post('/', auth, createLink);
router.get('/', auth, getLinks);
router.get('/search', auth, searchLinks);
router.get('/export', auth, exportData);
router.put('/:id', auth, editLink);
router.patch('/:id/status', auth, changeStatus);
router.get('/:id/analytics', auth, getAnalytics);
router.get('/r/:code', redirect); // redirect endpoint, can also be on root

module.exports = router;
