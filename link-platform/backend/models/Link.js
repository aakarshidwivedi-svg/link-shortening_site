const mongoose = require('mongoose');

const LinkSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  originalUrl: { type: String, required: true },
  shortCode: { type: String, required: true, unique: true },
  clicks: { type: Number, default: 0 },
  clickLimit: { type: Number, default: null },
  expiresAt: { type: Date, default: null },
  status: { type: String, enum: ['active','disabled','paused','expired'], default: 'active' },
  analytics: [
    {
      timestamp: { type: Date, default: Date.now },
      referrer: String,
      userAgent: String,
      ip: String,
    },
  ],
}, { timestamps: true });

module.exports = mongoose.model('Link', LinkSchema);
