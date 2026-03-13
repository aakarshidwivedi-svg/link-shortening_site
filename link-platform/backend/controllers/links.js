const Link = require('../models/Link');
const shortid = require('shortid');

// middleware to check auth
exports.createLink = async (req, res) => {
  try {
    const { originalUrl, clickLimit, expiresAt } = req.body;
    const shortCode = shortid.generate();
    const link = new Link({
      user: req.user.id,
      originalUrl,
      shortCode,
      clickLimit: clickLimit || null,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    });
    await link.save();
    res.json(link);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

exports.getLinks = async (req, res) => {
  const links = await Link.find({ user: req.user.id });
  res.json(links);
};

exports.editLink = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    const link = await Link.findOneAndUpdate({ _id: id, user: req.user.id }, updates, { new: true });
    if (!link) return res.status(404).json({ error: 'Link not found' });
    res.json(link);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

exports.changeStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'active','disabled','paused'
    const link = await Link.findOneAndUpdate(
      { _id: id, user: req.user.id },
      { status },
      { new: true }
    );
    if (!link) return res.status(404).json({ error: 'Link not found' });
    res.json(link);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

exports.getAnalytics = async (req, res) => {
  const { id } = req.params;
  const link = await Link.findOne({ _id: id, user: req.user.id });
  if (!link) return res.status(404).json({ error: 'Link not found' });
  res.json({ analytics: link.analytics, clicks: link.clicks });
};

// export all link analytics for a user as CSV or JSON
exports.exportData = async (req, res) => {
  const { format } = req.query; // csv or json
  const links = await Link.find({ user: req.user.id });
  if (format === 'csv') {
    const headers = ['shortCode','originalUrl','clicks','clickLimit','expiresAt','status'];
    const rows = links.map(l => headers.map(h => l[h]).join(','));
    res.header('Content-Type','text/csv');
    res.send(headers.join(',') + '\n' + rows.join('\n'));
  } else {
    res.json(links);
  }
};

// search links based on query parameters
exports.searchLinks = async (req, res) => {
  const { q, status } = req.query;
  const filter = { user: req.user.id };
  if (q) {
    filter.$or = [
      { originalUrl: new RegExp(q, 'i') },
      { shortCode: new RegExp(q, 'i') }
    ];
  }
  if (status) filter.status = status;
  const links = await Link.find(filter);
  res.json(links);
};

// redirect endpoint used by short urls
exports.redirect = async (req, res) => {
  try {
    const { code } = req.params;
    const link = await Link.findOne({ shortCode: code });
    if (!link) return res.status(404).send('Link not found');

    // check expiry and limits
    if (link.status !== 'active') return res.status(403).send('This link is currently inactive.');
    if (link.expiresAt && new Date() > link.expiresAt) {
      link.status = 'expired';
      await link.save();
      return res.status(410).send('This link has expired');
    }
    if (link.clickLimit && link.clicks >= link.clickLimit) {
      link.status = 'expired';
      await link.save();
      return res.status(410).send('This link has expired');
    }

    link.clicks += 1;
    link.analytics.push({
      referrer: req.get('Referrer') || '',
      userAgent: req.get('User-Agent') || '',
      ip: req.ip,
    });
    await link.save();
    res.redirect(link.originalUrl);
  } catch (err) {
    res.status(500).send(err.message);
  }
};
