const nodemailer = require('nodemailer');
const { Mail, Notification } = require('../models');
const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env;

const tx = SMTP_HOST
  ? nodemailer.createTransport({ host: SMTP_HOST, port: +SMTP_PORT || 587, auth: { user: SMTP_USER, pass: SMTP_PASS } })
  : null;

exports.smtpOn = !!tx;
if (tx) tx.verify().then(() => console.log('SMTP ready: emails will be delivered')).catch(e => console.warn('SMTP login failed, emails saved in outbox:', e.message));
else console.log('SMTP not set: emails are saved in the outbox and notification center');

exports.notify = async (hr, to, subject, body, opts = {}) => {
  let sent = false;
  try {
    if (tx && to) {
      await tx.sendMail({ from: MAIL_FROM || SMTP_USER, to, subject, text: body });
      sent = true;
    }
  } catch (e) { console.error('Email failed:', e.message); }
  await Notification.create({
    user: opts.userId || hr || null,
    roleTarget: opts.roleTarget || 'hr',
    title: subject,
    message: body.slice(0, 260),
    category: opts.category || 'Email'
  });
  return Mail.create({ hr, to: to || 'internal@hireflow.local', subject, body, sent });
};

exports.pushAlert = async ({ userId = null, roleTarget = 'hr', title, message, category = 'System', link = '' }) =>
  Notification.create({ user: userId, roleTarget, title, message, category, link });

exports.appUrl = () => process.env.APP_URL || 'http://localhost:5173';