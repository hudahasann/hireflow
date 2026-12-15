const router = require('express').Router();
const { Job, Application } = require('../models');
const { notify, appUrl } = require('../services/mail');
const { ah, auth, role, logActivity } = require('../middleware');

router.get('/', auth, ah(async (req, res) => {
  const isStaff = ['super_admin', 'hr', 'recruiter'].includes(req.user.role);
  const filter = isStaff ? { company: req.user.company } : { status: { $nin: ['Closed', 'Draft', 'Archived'] } };
  res.json(await Job.find(filter).sort('-createdAt'));
}));

router.post('/', auth, role('hr', 'recruiter'), ah(async (req, res) => {
  const { title, department, description, skills, minYears, deadline, slots, status } = req.body;
  const list = (Array.isArray(skills) ? skills : String(skills || '').split(','))
    .map(s => s.trim().toLowerCase()).filter(Boolean);
  if (!title?.trim() || !list.length) return res.status(400).json({ error: 'Add a job title and at least one required skill.' });
  const future = (Array.isArray(slots) ? slots : []).map(s => new Date(s)).filter(d => !isNaN(d));

  const job = await Job.create({
    company: req.user.company || "HireFlow Corp",
    hr: req.user._id,
    company: req.user.company || 'HireFlow Corp',
    title: title.trim(),
    department: department?.trim() || 'Engineering',
    description: description?.trim() || '',
    skills: list,
    minYears: Math.max(0, +minYears || 0),
    deadline: deadline ? new Date(deadline) : undefined,
    status: status || 'Active',
    slots: future
  });
  await logActivity(req.user, 'Recruitment', 'Created Job Requirement', job.title);
  res.json(job);
}));

router.patch('/:id', auth, role('hr', 'recruiter'), ah(async (req, res) => {
  const job = await Job.findOne({ _id: req.params.id, company: req.user.company });
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  const { title, department, description, skills, minYears, deadline, status } = req.body;
  if (title?.trim()) job.title = title.trim();
  if (department?.trim()) job.department = department.trim();
  if (description !== undefined) job.description = description;
  if (skills !== undefined) {
    job.skills = (Array.isArray(skills) ? skills : String(skills).split(',')).map(s => s.trim().toLowerCase()).filter(Boolean);
  }
  if (minYears !== undefined) job.minYears = Math.max(0, +minYears || 0);
  if (deadline !== undefined) job.deadline = deadline ? new Date(deadline) : null;
  if (status) job.status = status;
  await job.save();
  await logActivity(req.user, 'Recruitment', 'Updated Job Requirement', `${job.title} (${job.status})`);
  res.json(job);
}));

router.delete('/:id', auth, role('hr'), ah(async (req, res) => {
  const job = await Job.findOneAndDelete({ _id: req.params.id, company: req.user.company });
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  await logActivity(req.user, 'Recruitment', 'Deleted Job Requirement', job.title);
  res.json({ ok: true });
}));

router.post('/:id/slots', auth, role('hr', 'recruiter'), ah(async (req, res) => {
  const job = await Job.findOne({ _id: req.params.id, company: req.user.company });
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  if (!req.body.slot) return res.status(400).json({ error: 'Pick a valid date and time.' });
  job.slots.push(new Date(req.body.slot));
  await job.save();

  const waiting = await Application.find({ job: job._id, status: 'Shortlisted' });
  for (const a of waiting) {
    if (a.email) {
      await notify(req.user._id, a.email, `New interview slot for ${job.title}`,
        `Dear ${a.name},\n\nA new interview slot is now available for ${job.title}. Book it here: ${appUrl()}/dashboard`);
    }
  }
  await logActivity(req.user, 'Interviews', 'Added Interview Slot', `${job.title} - ${new Date(req.body.slot).toLocaleString()}`);
  res.json(job);
}));

router.delete('/:id/slots', auth, role('hr', 'recruiter'), ah(async (req, res) => {
  const job = await Job.findOneAndUpdate({ _id: req.params.id, company: req.user.company }, { $pull: { slots: new Date(req.body.slot) } }, { new: true });
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  res.json(job);
}));

module.exports = router;



