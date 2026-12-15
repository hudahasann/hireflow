const cron = require('node-cron');
const { Application } = require('../models');
const { notify } = require('./mail');

exports.startReminders = () => cron.schedule('0 * * * *', async () => {
  const cutoff = new Date(Date.now() - 3 * 864e5);
  const stale = await Application.find({ status: 'Under Review', reminded: { $ne: true }, createdAt: {$lt: cutoff } })
    .populate({ path: 'job', populate: 'hr' });
  for (const a of stale) {
    const hr = a.job?.hr;
    if (hr) {
      await notify(hr._id, hr.email, 'HR Reminder: Candidate awaiting review (3+ days)',
        `Application for ${a.job.title} (Match Score ${a.score}%) has been Under Review for over 3 days. Please shortlist or reject.`);
    }
    a.reminded = true;
    await a.save();
  }

  const soon = new Date(Date.now() + 24 * 3600 * 1000);
  const upcoming = await Application.find({
    status: 'Interview Scheduled',
    slot: { $gte: new Date(),$lte: soon }
  }).populate({ path: 'job', populate: 'hr' });

  for (const a of upcoming) {
    if (a.job?.hr && a.email) {
      await notify(a.job.hr._id, a.email, `Interview Reminder: ${a.job.title}`,
        `Reminder: Your interview for ${a.job.title} is scheduled at ${new Date(a.slot).toLocaleString()}. Meeting link: ${a.meet}`);
    }
  }
});