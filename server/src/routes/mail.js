const router = require('express').Router();
const { Mail, User } = require('../models');
const { ah, auth } = require('../middleware');

router.get('/status', auth, (req, res) => res.json({ smtp: require('../services/mail').smtpOn }));

router.get('/', auth, ah(async (req, res) => {
  const isStaff = ['super_admin', 'hr', 'recruiter'].includes(req.user.role);
  const filter = isStaff ? {} : { to: req.user.email };
  res.json(await Mail.find(filter).sort('-createdAt').limit(100));
}));

module.exports = router;

