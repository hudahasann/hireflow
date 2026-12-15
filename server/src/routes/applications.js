const router = require('express').Router();
const multer = require('multer');
const { Application, Job, Employee, User, Setting, Notification } = require('../models');
const { ah, auth, role, logActivity } = require('../middleware');
const { readCv, parse, scoreCv, hashBuffer } = require('../services/cv');
const { notify, appUrl } = require('../services/mail');
const { offerPdf } = require('../services/offer');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });
const fmt = d => new Date(d).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const code = n => Array.from({ length: n }, () => 'abcdefghijklmnopqrstuvwxyz'[Math.random() * 26 | 0]).join('');

const load = ah(async (req, res, next) => {
  req.app_ = await Application.findById(req.params.id).populate({ path: 'job', populate: 'hr' });
  if (!req.app_) return res.status(404).json({ error: 'Application not found.' });
  const isStaff = ['super_admin', 'hr', 'recruiter'].includes(req.user.role);
  const appCo = req.app_.company || req.app_.job?.company;
  if (isStaff && appCo && req.user.company && appCo !== req.user.company) {
    return res.status(403).json({ error: 'Access denied: cross-organization record.' });
  }
  next();
});

router.get('/', auth, ah(async (req, res) => {
  const isStaff = ['super_admin', 'hr', 'recruiter'].includes(req.user.role);
  if (isStaff) {
    const companyJobIds = await Job.find({ company: req.user.company }).distinct('_id');
    const filter = req.query.job
      ? { $and: [{ job: req.query.job }, { job: { $in: companyJobIds } }] }
      : { job: { $in: companyJobIds } };
    const list = await Application.find(filter)
      .populate('job', 'title department skills minYears company slots')
      .populate('candidate', 'name email phone')
      .sort('-score -createdAt');
    return res.json(list);
  }
  res.json(await Application.find({ candidate: req.user._id }).populate('job', 'title department skills slots company').sort('-createdAt'));
}));

router.post('/', auth, role('cand', 'employee'), upload.single('cv'), ah(async (req, res) => {
  const job = await Job.findById(req.body.job).populate('hr');
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  if (!req.file || req.file.mimetype !== 'application/pdf') return res.status(400).json({ error: 'Upload your CV as a PDF.' });
  if (await Application.findOne({ job: job._id, candidate: req.user._id })) return res.status(409).json({ error: 'You already applied to this job.' });

  const cvHash = hashBuffer(req.file.buffer);
  const existingDup = await Application.findOne({ job: job._id, cvHash });

  let text;
  try { text = await readCv(req.file.buffer); } catch (_) {
    return res.status(400).json({ error: 'Could not read this PDF. Use a text-based CV, not a scanned image.' });
  }
  const p = parse(text);
  const s = await scoreCv(text, p, job);
  const status = s.score >= cfg.autoShortlistThreshold ? 'Shortlisted' : s.score < cfg.autoRejectThreshold ? 'Rejected' : 'Under Review';
  const companyName = job.company || job.hr?.company || 'HireFlow Corp';
  const cfg = (await Setting.findOne({ key: companyName })) || (await Setting.findOne({ key: 'global' })) || { autoShortlistThreshold: 80, autoRejectThreshold: 50 };

  const a = await Application.create({
    company: companyName,
    job: job._id,
    candidate: req.user._id,
    name: req.user.name || p.name,
    email: req.user.email,
    phone: p.phone || req.user.phone || '',
    education: p.education || '',
    experienceSummary: p.experienceSummary || '',
    file: req.file.originalname,
    cvHash,
    isDuplicate: !!existingDup,
    duplicateOf: existingDup ? existingDup.name : '',
    skills: p.skills || [],
    yrs: p.yrs || 0,
    score: s.score,
    matched: s.matched || [],
    summary: s.summary,
    aiRecommended: s.score >= 75,
    status
  });

  await Notification.create({
    company: companyName,
    user: job.hr?._id,
    roleTarget: 'hr',
    title: `New Application: ${a.name}`,
    message: `${a.name} applied for ${job.title} (AI Match Score: ${a.score}%, Status: ${status}).`,
    category: 'Recruitment'
  });

  if (job.hr) {
    await notify(job.hr._id, a.email, `Application Received: ${job.title}`,
      `Dear ${a.name},\n\nThank you for applying to ${job.title} at ${companyName}. Your application has been received and screened (Current Status: ${status}).`);
    if (status === 'Shortlisted') {
      await notify(job.hr._id, a.email, `Book your interview for ${job.title}`,
        `Dear ${a.name},\n\nGood news! You have been shortlisted (Match Score ${a.score}%). Book your interview here: ${appUrl()}/dashboard`);
    } else if (status === 'Rejected') {
      await notify(job.hr._id, a.email, `Application Update: ${job.title}`,
        `Dear ${a.name},\n\nThank you for applying for ${job.title}. After reviewing your profile against our requirements, we will not be moving forward at this time.`);
    }
  }
  await logActivity({ ...req.user.toObject(), company: companyName }, 'Recruitment', 'Candidate Applied', `${a.name} -> ${job.title} (${a.score}%)`);
  res.json(a);
}));

router.post('/bulk-screen', auth, role('hr', 'recruiter'), upload.array('cvs', 25), ah(async (req, res) => {
  const job = await Job.findById(req.body.job);
  if (!job) return res.status(404).json({ error: 'Select a target job requirement first.' });
  if (!req.files || !req.files.length) return res.status(400).json({ error: 'Select one or more PDF CVs to upload.' });

  const results = [];
  for (const file of req.files) {
    if (file.mimetype !== 'application/pdf') continue;
    const cvHash = hashBuffer(file.buffer);
    const existingDup = await Application.findOne({ job: job._id, cvHash });
    let text = '';
    try { text = await readCv(file.buffer); } catch (_) { continue; }
    const p = parse(text);
    const s = await scoreCv(text, p, job);
    const candName = p.name || file.originalname.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
    const candEmail = p.email || `${candName.toLowerCase().replace(/[^a-z0-9]/g, '.')}@applicant.local`;
    const emailDup = await Application.findOne({ job: job._id, email: candEmail });

    const created = await Application.create({
      company: job.company || req.user.company,
      job: job._id,
      name: candName,
      email: candEmail,
      phone: p.phone || '',
      education: p.education || '',
      experienceSummary: p.experienceSummary || '',
      file: file.originalname,
      cvHash,
      isDuplicate: !!(existingDup || emailDup),
      duplicateOf: (existingDup || emailDup)?.name || '',
      skills: p.skills || [],
      yrs: p.yrs || 0,
      score: s.score,
      matched: s.matched || [],
      summary: s.summary,
      aiRecommended: s.score >= 75,
      status: 'Under Review'
    });
    results.push(created);
  }
  await logActivity(req.user, 'AI Screening', 'Bulk CV Screening', `Processed ${results.length} CVs for ${job.title}`);
  res.json({ processed: results.length, candidates: results });
}));

router.patch('/:id', auth, role('hr', 'recruiter'), load, ah(async (req, res) => {
  const a = req.app_;
  const prevStatus = a.status;
  const fields = ['name', 'email', 'phone', 'education', 'experienceSummary', 'yrs', 'status', 'interviewFeedback', 'interviewResult', 'meet'];
  fields.forEach(k => { if (req.body[k] !== undefined) a[k] = req.body[k]; });
  if (req.body.skills !== undefined) {
    a.skills = Array.isArray(req.body.skills) ? req.body.skills : String(req.body.skills).split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  }
  if (req.body.slot !== undefined) {
    a.slot = req.body.slot ? new Date(req.body.slot) : null;
    if (req.body.slot && !a.meet) a.meet = `https://meet.google.com/${code(3)}-${code(4)}-${code(3)}`;
    if (req.body.slot && !req.body.status) a.status = 'Interview Scheduled';
    a.interviewHistory.push({
      slot: a.slot,
      meet: a.meet,
      status: a.status,
      feedback: a.interviewFeedback,
      result: a.interviewResult
    });
  }
  if (req.body.note?.trim()) {
    a.notes.push({ author: req.user.name, text: req.body.note.trim() });
  }
  await a.save();

  if (a.status !== prevStatus && a.email) {
    if (a.status === 'Shortlisted') {
      await notify(req.user._id, a.email, `Shortlisted: ${a.job.title}`,
        `Dear ${a.name},\n\nCongratulations! You have been shortlisted for ${a.job.title}. Book your interview slot in HireFlow: ${appUrl()}/dashboard`);
    } else if (a.status === 'Rejected') {
      await notify(req.user._id, a.email, `Application Status: ${a.job.title}`,
        `Dear ${a.name},\n\nThank you for your interest in ${a.job.title}. After careful evaluation, we will not be moving forward.`);
    } else if (a.status === 'Interview Scheduled' && a.slot) {
      await notify(req.user._id, a.email, `Interview Scheduled: ${a.job.title}`,
        `Dear ${a.name},\n\nYour interview for ${a.job.title} is scheduled for ${fmt(a.slot)}.\nGoogle Meet Link: ${a.meet}`);
    }
  }
  await logActivity(req.user, 'Candidates', 'Updated Candidate', `${a.name} (${a.status})`);
  res.json(a);
}));

router.patch('/:id/shortlist', auth, role('hr', 'recruiter'), load, ah(async (req, res) => {
  const a = req.app_;
  a.status = 'Shortlisted';
  await a.save();
  if (a.email) {
    await notify(req.user._id, a.email, `Book your interview for ${a.job.title}`,
      `Dear ${a.name},\n\nYou have been shortlisted for ${a.job.title}. Book your interview here: ${appUrl()}/dashboard`);
  }
  await logActivity(req.user, 'Candidates', 'Shortlisted Candidate', a.name);
  res.json(a);
}));

router.patch('/:id/reject', auth, role('hr', 'recruiter'), load, ah(async (req, res) => {
  const a = req.app_;
  a.status = 'Rejected';
  await a.save();
  if (a.email) {
    await notify(req.user._id, a.email, `Your application for ${a.job.title}`,
      `Dear ${a.name},\n\nThank you for your interest in ${a.job.title}. After review we will not be moving forward.`);
  }
  await logActivity(req.user, 'Candidates', 'Rejected Candidate', a.name);
  res.json(a);
}));

router.post('/:id/book', auth, role('cand', 'employee'), load, ah(async (req, res) => {
  const a = req.app_, when = new Date(req.body.slot);
  if (a.status !== 'Shortlisted') return res.status(400).json({ error: 'You can book once you are shortlisted.' });
  const job = await Job.findOneAndUpdate({ _id: a.job._id, slots: when }, { $pull: { slots: when } });
  if (!job) return res.status(409).json({ error: 'That slot was just taken. Pick another one.' });
  a.slot = when;
  a.meet = `https://meet.google.com/${code(3)}-${code(4)}-${code(3)}`;
  a.status = 'Interview Scheduled';
  a.interviewHistory.push({ slot: when, meet: a.meet, status: 'Interview Scheduled' });
  await a.save();

  const companyName = a.job.company || a.job.hr?.company || 'HireFlow Corp';
  await Notification.create({
    company: companyName,
    user: a.job.hr?._id,
    roleTarget: 'hr',
    title: `Interview Booked: ${a.name}`,
    message: `${a.name} confirmed an interview slot for ${a.job.title} on ${fmt(when)}.`,
    category: 'Interviews'
  });

  const body = `Interview for ${a.job.title}\nWhen: ${fmt(when)}\nMeeting link: ${a.meet}`;
  if (a.job.hr) {
    await notify(a.job.hr._id, a.email, `Interview confirmed: ${a.job.title}`, body);
    await notify(a.job.hr._id, a.job.hr.email, `Interview booked: ${a.name}`, body);
  }
  await logActivity({ ...req.user.toObject(), company: companyName }, 'Interviews', 'Candidate Booked Slot', `${a.name} -> ${a.job.title} (${fmt(when)})`);
  res.json(a);
}));

router.post('/:id/hire', auth, role('super_admin', 'hr'), load, ah(async (req, res) => {
  const a = req.app_;
  if (!req.body.salary?.trim()) return res.status(400).json({ error: 'Enter the offered salary first.' });
  a.offer = {
    salary: req.body.salary.trim(),
    designation: req.body.designation?.trim() || a.job.title,
    joiningDate: req.body.joiningDate || new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10),
    department: req.body.department?.trim() || a.job.department || 'Engineering',
    at: new Date()
  };
  a.status = req.body.markHired ? 'Hired' : 'Offer Sent';

  if (req.body.markHired && !a.hiredEmployeeId) {
    const count = await Employee.countDocuments();
    const emp = await Employee.create({
      company: a.job?.company || req.user.company,
      user: a.candidate || undefined,
      application: a._id,
      employeeCode: 'EMP-' + String(1001 + count),
      name: a.name,
      email: a.email,
      phone: a.phone,
      department: a.offer.department,
      position: a.offer.designation,
      joiningDate: new Date(a.offer.joiningDate),
      salary: a.offer.salary,
      status: 'Active',
      history: [{ action: 'Hired from Recruitment', details: `Converted from ${a.job.title} pipeline`, by: req.user.name }]
    });
    a.hiredEmployeeId = emp._id;
    if (a.candidate) {
      await User.findByIdAndUpdate(a.candidate, { role: 'employee', company: emp.company, department: emp.department, position: emp.position });
    }
  }

  await a.save();
  if (a.email) {
    await notify(req.user._id, a.email, `Offer Letter: ${a.offer.designation}`,
      `Dear ${a.name},\n\nCongratulations! Your offer letter for ${a.offer.designation} (${a.offer.salary}) is ready in HireFlow.\n\n${req.user.company}`);
  }
  await logActivity(req.user, 'Recruitment', a.status, `${a.name} - ${a.offer.designation}`);
  res.json(a);
}));

router.post('/:id/accept', auth, role('cand', 'employee'), load, ah(async (req, res) => {
  const a = req.app_;
  if (!['Offered', 'Offer Sent'].includes(a.status)) return res.status(400).json({ error: 'There is no active offer to accept.' });
  a.accepted = true;
  a.status = 'Hired';

  const companyName = a.job?.company || a.job?.hr?.company || 'HireFlow Corp';
  if (!a.hiredEmployeeId) {
    const count = await Employee.countDocuments();
    const emp = await Employee.create({
      company: companyName,
      user: a.candidate || req.user._id,
      application: a._id,
      employeeCode: 'EMP-' + String(1001 + count),
      name: a.name,
      email: a.email,
      phone: a.phone,
      department: a.offer?.department || a.job?.department || 'Engineering',
      position: a.offer?.designation || a.job?.title || 'Associate',
      joiningDate: a.offer?.joiningDate ? new Date(a.offer.joiningDate) : new Date(),
      salary: a.offer?.salary || '',
      status: 'Active',
      history: [{ action: 'Offer Accepted', details: `Accepted offer for ${a.job?.title}`, by: a.name }]
    });
    a.hiredEmployeeId = emp._id;
    await User.findByIdAndUpdate(a.candidate || req.user._id, {
      role: 'employee',
      company: companyName,
      department: emp.department,
      position: emp.position
    });
  }

  await a.save();
  await Notification.create({
    company: companyName,
    user: a.job.hr?._id,
    roleTarget: 'hr',
    title: `Offer Accepted: ${a.name}`,
    message: `${a.name} accepted the offer for ${a.job.title} and has been onboarded to the Employee Directory.`,
    category: 'Recruitment'
  });

  if (a.job.hr) {
    await notify(a.job.hr._id, a.job.hr.email, `Offer accepted: ${a.name}`, `${a.name} accepted the offer for ${a.job.title}.`);
  }
  await logActivity({ ...req.user.toObject(), company: companyName }, 'Recruitment', 'Offer Accepted & Onboarded', `${a.name} -> ${a.job.title}`);
  res.json(a);
}));

router.get('/:id/offer.pdf', auth, load, ah(async (req, res) => {
  const a = req.app_;
  if (!a.offer?.salary) return res.status(404).json({ error: 'No offer generated yet.' });
  offerPdf(a, a.job, a.job.hr?.company || req.user.company || 'HireFlow Corp', res);
}));

module.exports = router;

