const router = require('express').Router();
const {
  User, Department, Job, Application, Employee,
  Attendance, Leave, GeneratedDoc, Notification, ActivityLog, Setting
} = require('../models');
const { ah, auth, role, logActivity } = require('../middleware');
const { notify, pushAlert } = require('../services/mail');
const { buildDocumentPdf } = require('../services/offer');

const todayStr = () => new Date().toISOString().slice(0, 10);
const nextEmpCode = async () => {
  const last = await Employee.findOne().sort('-createdAt');
  const num = last?.employeeCode ? parseInt(last.employeeCode.replace(/\D/g, ''), 10) : 1000;
  return 'EMP-' + String((isNaN(num) ? 1000 : num) + 1);
};

router.get('/dashboard', auth, ah(async (req, res) => {
  const today = todayStr();
  const co = req.user.company;
  if (req.user.role === 'employee') {
    const me = await Employee.findOne({ company: co, $or: [{ user: req.user._id }, { email: req.user.email }] });
    const myAtt = me ? await Attendance.find({ company: co, employee: me._id }).sort('-date') : [];
    const myLeaves = me ? await Leave.find({ company: co, employee: me._id }).sort('-createdAt') : [];
    const todayRec = myAtt.find(a => a.date === today) || null;
    const notifications = await Notification.find({
      company: co,
      $or: [{ user: req.user._id }, { recipientEmail: req.user.email }, { roleTarget: 'employee' }]
    }).sort('-createdAt').limit(10);
    return res.json({
      employeeProfile: me,
      todayRecord: todayRec,
      kpis: {
        presentDays: myAtt.filter(a => ['Present', 'Late'].includes(a.status)).length,
        lateDays: myAtt.filter(a => a.status === 'Late').length,
        approvedLeaves: myLeaves.filter(l => l.status === 'Approved').length,
        pendingLeaves: myLeaves.filter(l => l.status === 'Pending').length
      },
      notifications
    });
  }
  const coJobIds = await Job.find({ company: co }).distinct('_id');
  const [
    totalEmployees, activeEmployees, totalCandidates, activeJobs,
    newApplications, shortlistedCandidates, upcomingInterviews,
    pendingLeaves, todayAttendance, recentActivities, notifications,
    jobs, applications, departments, employees
  ] = await Promise.all([
    Employee.countDocuments({ company: co }),
    Employee.countDocuments({ company: co, status: 'Active' }),
    Application.countDocuments({ job: { $in: coJobIds } }),
    Job.countDocuments({ company: co, status: 'Active' }),
    Application.countDocuments({ job: { $in: coJobIds }, status: 'Under Review' }),
    Application.countDocuments({ job: { $in: coJobIds }, status: 'Shortlisted' }),
    Application.countDocuments({ job: { $in: coJobIds }, status: 'Interview Scheduled' }),
    Leave.countDocuments({ company: co, status: 'Pending' }),
    Attendance.find({ company: co, date: today }).populate('employee', 'name department position'),
    ActivityLog.find({ company: co }).sort('-createdAt').limit(12),
    Notification.find({ company: co }).sort('-createdAt').limit(12),
    Job.find({ company: co }).sort('-createdAt'),
    Application.find({ job: { $in: coJobIds } }).populate('job', 'title department'),
    Department.find({ org: co }),
    Employee.find({ company: co })
  ]);

  const stageCounts = {};
  ['Under Review', 'Shortlisted', 'Interview Scheduled', 'Interview Completed', 'Selected', 'Offer Sent', 'Hired', 'Rejected'].forEach(s => {
    stageCounts[s] = applications.filter(a => a.status === s || (s === 'Offer Sent' && a.status === 'Offered')).length;
  });

  const deptMap = {};
  employees.forEach(e => { deptMap[e.department || 'General'] = (deptMap[e.department || 'General'] || 0) + 1; });

  res.json({
    kpis: {
      totalEmployees,
      activeEmployees,
      totalCandidates,
      activeJobs,
      newApplications,
      shortlistedCandidates,
      upcomingInterviews,
      pendingLeaves,
      presentToday: todayAttendance.filter(a => ['Present', 'Late'].includes(a.status)).length,
      lateToday: todayAttendance.filter(a => a.status === 'Late').length
    },
    stageCounts,
    departmentStats: Object.entries(deptMap).map(([name, count]) => ({ name, count })),
    todayAttendance,
    recentActivities,
    notifications,
    departmentsCount: departments.length,
    jobsCount: jobs.length
  });
}));

router.get('/departments', auth, ah(async (req, res) => {
  res.json(await Department.find({ org: req.user.company }).sort('name'));
}));

router.post('/departments', auth, role('super_admin', 'hr'), ah(async (req, res) => {
  if (!req.body.name?.trim()) return res.status(400).json({ error: 'Department name is required.' });
  const dept = await Department.create({
    org: req.user.company,
    name: req.body.name.trim(),
    head: req.body.head?.trim() || '',
    description: req.body.description?.trim() || ''
  });
  await logActivity(req.user, 'Departments', 'Added Department', dept.name);
  res.json(dept);
}));

router.delete('/departments/:id', auth, role('super_admin', 'hr'), ah(async (req, res) => {
  await Department.findOneAndDelete({ _id: req.params.id, org: req.user.company });
  res.json({ ok: true });
}));

router.get('/employees', auth, ah(async (req, res) => {
  if (req.user.role === 'employee') {
    const me = await Employee.find({ $or: [{ user: req.user._id }, { email: req.user.email }] });
    return res.json(me);
  }
  res.json(await Employee.find({ company: req.user.company }).sort('-createdAt'));
}));

router.post('/employees', auth, role('super_admin', 'hr'), ah(async (req, res) => {
  const { name, email, phone, department, position, joiningDate, salary, status, applicationId } = req.body;
  if (!name?.trim() || !email?.trim() || !position?.trim())
    return res.status(400).json({ error: 'Name, email, and position are required.' });

  const employeeCode = await nextEmpCode();
  const emp = await Employee.create({
    company: req.user.company,
    application: applicationId || undefined,
    employeeCode,
    name: name.trim(),
    email: email.toLowerCase().trim(),
    phone: phone || '',
    department: department || 'General',
    position: position.trim(),
    joiningDate: joiningDate ? new Date(joiningDate) : new Date(),
    salary: salary || '',
    status: status || 'Active',
    history: [{ action: 'Created', details: `Assigned ID ${employeeCode} in ${department || 'General'}`, by: req.user.name }]
  });

  if (applicationId) {
    await Application.findByIdAndUpdate(applicationId, { status: 'Hired', hiredEmployeeId: emp._id });
  }
  await pushAlert({
    company: req.user.company,
    roleTarget: 'hr',
    title: 'New Employee Added',
    message: `${emp.name} (${emp.employeeCode}) joined ${emp.department} as ${emp.position}.`,
    category: 'Employees'
  });
  await logActivity(req.user, 'Employees', 'Added Employee', `${emp.name} (${emp.employeeCode})`);
  res.json(emp);
}));

router.patch('/employees/:id', auth, role('super_admin', 'hr'), ah(async (req, res) => {
  const emp = await Employee.findOne({ _id: req.params.id, company: req.user.company });
  if (!emp) return res.status(404).json({ error: 'Employee not found.' });
  const updates = [];
  ['name', 'email', 'phone', 'department', 'position', 'salary', 'status'].forEach(k => {
    if (req.body[k] !== undefined && req.body[k] !== emp[k]) {
      updates.push(`${k}: ${emp[k]} -> ${req.body[k]}`);
      emp[k] = req.body[k];
    }
  });
  if (req.body.joiningDate) emp.joiningDate = new Date(req.body.joiningDate);
  if (updates.length) {
    emp.history.push({ action: 'Profile Updated', details: updates.join('; '), by: req.user.name });
  }
  await emp.save();
  await logActivity(req.user, 'Employees', 'Updated Employee', `${emp.name} (${emp.employeeCode})`);
  res.json(emp);
}));

router.get('/attendance', auth, ah(async (req, res) => {
  const filter = { company: req.user.company };
  if (req.query.date) filter.date = req.query.date;
  if (req.query.month) filter.date = new RegExp('^' + req.query.month);
  if (req.user.role === 'employee') {
    const emp = await Employee.findOne({ $or: [{ user: req.user._id }, { email: req.user.email }] });
    if (!emp) return res.json([]);
    filter.employee = emp._id;
  }
  res.json(await Attendance.find(filter).populate('employee', 'name employeeCode department position').sort('-date -checkIn'));
}));

router.post('/attendance/check-in', auth, ah(async (req, res) => {
  const date = todayStr();
  let emp = req.body.employeeId
    ? await Employee.findById(req.body.employeeId)
    : await Employee.findOne({ $or: [{ user: req.user._id }, { email: req.user.email }] });
  if (!emp) return res.status(404).json({ error: 'No employee profile linked to this account.' });

  let rec = await Attendance.findOne({ employee: emp._id, date });
  if (rec) return res.status(409).json({ error: 'Already checked in today.' });

  const now = new Date();
  const isLate = now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 30);
  rec = await Attendance.create({
    company: emp.company || req.user.company,
    employee: emp._id,
    user: req.user._id,
    date,
    checkIn: now,
    status: isLate ? 'Late' : 'Present'
  });
  await logActivity(req.user, 'Attendance', 'Check-In', `${emp.name} at ${now.toLocaleTimeString()}`);
  res.json(await rec.populate('employee', 'name employeeCode department position'));
}));

router.post('/attendance/check-out', auth, ah(async (req, res) => {
  const date = todayStr();
  let emp = req.body.employeeId
    ? await Employee.findById(req.body.employeeId)
    : await Employee.findOne({ $or: [{ user: req.user._id }, { email: req.user.email }] });
  if (!emp) return res.status(404).json({ error: 'No employee profile linked.' });

  const rec = await Attendance.findOne({ employee: emp._id, date });
  if (!rec) return res.status(400).json({ error: 'You must check in first.' });
  rec.checkOut = new Date();
  await rec.save();
  await logActivity(req.user, 'Attendance', 'Check-Out', `${emp.name} at ${rec.checkOut.toLocaleTimeString()}`);
  res.json(await rec.populate('employee', 'name employeeCode department position'));
}));

router.post('/attendance/mark', auth, role('super_admin', 'hr'), ah(async (req, res) => {
  const { employeeId, date, status, checkIn, checkOut, correctionNote } = req.body;
  const emp = await Employee.findOne({ _id: employeeId, company: req.user.company });
  if (!emp) return res.status(404).json({ error: 'Employee not found.' });
  const targetDate = date || todayStr();

  let rec = await Attendance.findOne({ employee: emp._id, date: targetDate });
  if (!rec) {
    rec = new Attendance({ company: emp.company || req.user.company, employee: emp._id, date: targetDate });
  }
  rec.company = emp.company || req.user.company;
  rec.status = status || 'Present';
  if (checkIn) rec.checkIn = new Date(`${targetDate}T${checkIn}`);
  if (checkOut) rec.checkOut = new Date(`${targetDate}T${checkOut}`);
  rec.correctedBy = req.user.name;
  rec.correctionNote = correctionNote || 'HR Authorized Entry';
  await rec.save();
  await logActivity(req.user, 'Attendance', 'HR Attendance Entry/Correction', `${emp.name} (${targetDate}: ${rec.status})`);
  res.json(await rec.populate('employee', 'name employeeCode department position'));
}));

router.get('/leaves', auth, ah(async (req, res) => {
  if (req.user.role === 'employee') {
    const emp = await Employee.findOne({ $or: [{ user: req.user._id }, { email: req.user.email }] });
    if (!emp) return res.json([]);
    return res.json(await Leave.find({ employee: emp._id }).populate('employee', 'name employeeCode department leaveBalance').sort('-createdAt'));
  }
  res.json(await Leave.find({ company: req.user.company }).populate('employee', 'name employeeCode department email leaveBalance').sort('-createdAt'));
}));

router.post('/leaves', auth, ah(async (req, res) => {
  const { leaveType, startDate, endDate, reason, employeeId } = req.body;
  if (!startDate || !endDate || !reason?.trim())
    return res.status(400).json({ error: 'Start date, end date, and reason are required.' });

  const emp = employeeId
    ? await Employee.findById(employeeId)
    : await Employee.findOne({ $or: [{ user: req.user._id }, { email: req.user.email }] });
  if (!emp) return res.status(404).json({ error: 'Employee profile not found.' });

  const days = Math.max(1, Math.round((new Date(endDate) - new Date(startDate)) / 864e5) + 1);
  const co = emp.company || req.user.company;
  const leave = await Leave.create({
    company: co,
    employee: emp._id,
    user: req.user._id,
    leaveType: leaveType || 'Annual',
    startDate,
    endDate,
    days,
    reason: reason.trim()
  });

  await pushAlert({
    company: co,
    roleTarget: 'hr',
    title: `Leave Request: ${emp.name}`,
    message: `${emp.name} requested ${days} day(s) of ${leave.leaveType} leave (${startDate} to ${endDate}).`,
    category: 'Leave'
  });
  await logActivity(req.user, 'Leaves', 'Submitted Leave Request', `${emp.name} (${days}d ${leave.leaveType})`);
  res.json(await leave.populate('employee', 'name employeeCode department email leaveBalance'));
}));

router.patch('/leaves/:id', auth, role('super_admin', 'hr'), ah(async (req, res) => {
  const leave = await Leave.findOne({ _id: req.params.id, company: req.user.company }).populate('employee');
  if (!leave) return res.status(404).json({ error: 'Leave request not found.' });
  const { status, reviewNote } = req.body;
  if (!['Approved', 'Rejected'].includes(status)) return res.status(400).json({ error: 'Invalid decision.' });

  leave.status = status;
  leave.reviewedBy = req.user.name;
  leave.reviewNote = reviewNote || '';
  await leave.save();

  if (status === 'Approved' && leave.employee) {
    const key = leave.leaveType.toLowerCase();
    if (leave.employee.leaveBalance && leave.employee.leaveBalance[key] !== undefined) {
      leave.employee.leaveBalance[key] = Math.max(0, leave.employee.leaveBalance[key] - leave.days);
      await leave.employee.save();
    }
  }

  if (leave.employee?.email) {
    await notify(req.user._id, leave.employee.email, `Leave Request ${status}`,
      `Dear ${leave.employee.name},\n\nYour ${leave.leaveType} leave request (${leave.startDate} to ${leave.endDate}) has been ${status} by ${req.user.name}.${reviewNote ? `\nNote: ${reviewNote}` : ''}`);
  }
  await logActivity(req.user, 'Leaves', `Leave ${status}`, `${leave.employee?.name} (${leave.startDate})`);
  res.json(leave);
}));

router.get('/documents', auth, ah(async (req, res) => {
  if (req.user.role === 'employee') {
    return res.json(await GeneratedDoc.find({ recipientEmail: req.user.email }).sort('-createdAt'));
  }
  res.json(await GeneratedDoc.find({ company: req.user.company }).sort('-createdAt').limit(100));
}));

router.post('/documents', auth, role('super_admin', 'hr', 'recruiter'), ah(async (req, res) => {
  const { templateType, recipientName, recipientEmail, designation, department, salary, joiningDate, employeeCode, customBody, employeeId, applicationId } = req.body;
  if (!templateType || !recipientName?.trim())
    return res.status(400).json({ error: 'Template type and recipient name are required.' });

  const doc = await GeneratedDoc.create({
    company: req.user.company,
    templateType,
    recipientName: recipientName.trim(),
    recipientEmail: recipientEmail?.trim() || '',
    employee: employeeId || undefined,
    application: applicationId || undefined,
    payload: { designation, department, salary, joiningDate, employeeCode, customBody, date: new Date() },
    createdBy: req.user._id
  });

  if (employeeId) {
    await Employee.findByIdAndUpdate(employeeId, {
      $push: { documents: { title: templateType, type: templateType, meta: doc.payload } }
    });
  }
  if (recipientEmail) {
    await notify(req.user._id, recipientEmail, `HR Document Issued: ${templateType}`,
      `Dear ${recipientName},\n\nYour ${templateType} has been generated by Human Resources and is available for download in your HireFlow portal.`);
  }
  await logActivity(req.user, 'Documents', `Generated ${templateType}`, recipientName);
  res.json(doc);
}));

router.get('/documents/:id/pdf', auth, ah(async (req, res) => {
  const doc = await GeneratedDoc.findById(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found.' });
  buildDocumentPdf(doc.templateType, { recipientName: doc.recipientName, ...doc.payload }, req.user.company || 'HireFlow Corp', res);
}));

router.get('/notifications', auth, ah(async (req, res) => {
  const isStaff = ['super_admin', 'hr', 'recruiter'].includes(req.user.role);
  const filter = isStaff ? { company: req.user.company } : { $or: [{ user: req.user._id }, { roleTarget: req.user.role }] };
  res.json(await Notification.find(filter).sort('-createdAt').limit(40));
}));

router.patch('/notifications/read-all', auth, ah(async (req, res) => {
  const isStaff = ['super_admin', 'hr', 'recruiter'].includes(req.user.role);
  const filter = isStaff ? { company: req.user.company, read: false } : { user: req.user._id, read: false };
  await Notification.updateMany(filter, { read: true });
  res.json({ ok: true });
}));

router.post('/assistant', auth, ah(async (req, res) => {
  const q = String(req.body.prompt || '').trim();
  if (!q) return res.status(400).json({ error: 'Ask a question first.' });
  const low = q.toLowerCase();
  const co = req.user.company;

  if (req.user.role === 'employee') {
    const emp = await Employee.findOne({ $or: [{ user: req.user._id }, { email: req.user.email }] });
    const myLeaves = emp ? await Leave.find({ employee: emp._id }) : [];
    const reply = emp
      ? `Hi ${emp.name} (${emp.employeeCode}), you are in ${emp.department} as ${emp.position}. Remaining Leave Balances - Annual: ${emp.leaveBalance.annual}d, Sick: ${emp.leaveBalance.sick}d, Casual: ${emp.leaveBalance.casual}d. Total leave requests submitted: ${myLeaves.length}.`
      : 'Your employee profile is active. Use the Attendance and Leave tabs to check in or submit leave requests.';
    return res.json({ reply });
  }

  const coJobIds = await Job.find({ company: co }).distinct('_id');
  const [jobs, apps, emps, leaves, att] = await Promise.all([
    Job.find({ company: co, status: 'Active' }),
    Application.find({ job: { $in: coJobIds } }).populate('job', 'title').sort('-score'),
    Employee.find({ company: co, status: 'Active' }),
    Leave.find({ company: co, status: 'Pending' }).populate('employee', 'name'),
    Attendance.find({ company: co, date: todayStr() })
  ]);

  if (process.env.ANTHROPIC_API_KEY) {
    try {
      const context = JSON.stringify({
        company: co,
        activeJobs: jobs.map(j => ({ title: j.title, dept: j.department, skills: j.skills })),
        topCandidates: apps.slice(0, 10).map(a => ({ name: a.name, job: a.job?.title, score: a.score, status: a.status, summary: a.summary })),
        employeeCount: emps.length,
        pendingLeaves: leaves.map(l => ({ employee: l.employee?.name, type: l.leaveType, days: l.days })),
        todayAttendanceCount: att.length
      });
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({
          model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5',
          max_tokens: 450,
          messages: [{ role: 'user', content: `You are HireFlow AI HR Assistant for ${co}. Answer concisely using ONLY this live organization data:\n${context}\n\nQuestion: ${q}` }]
        })
      });
      const j = await r.json();
      const text = (j.content || []).map(c => c.text || '').join('').trim();
      if (text) return res.json({ reply: text });
    } catch (_) {}
  }

  let reply = '';
  if (low.includes('candidate') || low.includes('shortlist') || low.includes('score') || low.includes('cv') || low.includes('top')) {
    const top = apps.slice(0, 5);
    reply = top.length
      ? `Top ranked candidates across ${apps.length} applications:\n` +
        top.map((a, i) => `${i + 1}. ${a.name} - ${a.score}% match for ${a.job?.title || 'Role'} (${a.status}). ${a.summary || ''}`).join('\n')
      : 'No candidate applications have been submitted yet.';
  } else if (low.includes('pending') || low.includes('task') || low.includes('leave') || low.includes('todo')) {
    const underRev = apps.filter(a => a.status === 'Under Review').length;
    reply = `Pending HR Action Items:\n- ${underRev} candidate CV(s) awaiting manual review\n- ${leaves.length} pending leave request(s) awaiting approval\n- ${apps.filter(a => a.status === 'Shortlisted').length} shortlisted candidate(s) ready for interview scheduling`;
  } else if (low.includes('employee') || low.includes('attendance') || low.includes('staff') || low.includes('department')) {
    reply = `Workforce Summary (${co}):\n- Active Employees: ${emps.length}\n- Checked-in Today (${todayStr()}): ${att.length}\n- Pending Leave Approvals: ${leaves.length}`;
  } else {
    reply = `${co} Live Snapshot:\n- Active Positions: ${jobs.length}\n- Total Candidates: ${apps.length} (${apps.filter(a => a.status === 'Shortlisted').length} Shortlisted, ${apps.filter(a => a.status === 'Hired').length} Hired)\n- Active Employees: ${emps.length}\n- Pending Leaves: ${leaves.length}\n\nAsk me to summarize top candidates, explain CV match scores, or list pending HR tasks.`;
  }
  res.json({ reply });
}));

router.get('/reports/summary', auth, role('super_admin', 'hr', 'recruiter'), ah(async (req, res) => {
  const co = req.user.company;
  const coJobIds = await Job.find({ company: co }).distinct('_id');
  const [jobs, apps, emps, att, leaves] = await Promise.all([
    Job.find({ company: co }),
    Application.find({ job: { $in: coJobIds } }).populate('job', 'title department'),
    Employee.find({ company: co }),
    Attendance.find({ company: co }),
    Leave.find({ company: co }).populate('employee', 'name department')
  ]);
  res.json({
    recruitmentPerformance: jobs.map(j => {
      const ja = apps.filter(a => String(a.job?._id) === String(j._id));
      const avgScore = ja.length ? Math.round(ja.reduce((s, x) => s + x.score, 0) / ja.length) : 0;
      return {
        jobTitle: j.title,
        department: j.department,
        status: j.status,
        applicants: ja.length,
        shortlisted: ja.filter(a => a.status === 'Shortlisted').length,
        interviewed: ja.filter(a => ['Interview Scheduled', 'Interview Completed'].includes(a.status)).length,
        hired: ja.filter(a => a.status === 'Hired').length,
        avgMatchScore: avgScore
      };
    }),
    attendanceSummary: {
      totalRecords: att.length,
      present: att.filter(a => a.status === 'Present').length,
      late: att.filter(a => a.status === 'Late').length,
      absent: att.filter(a => a.status === 'Absent').length
    },
    leaveSummary: {
      total: leaves.length,
      approved: leaves.filter(l => l.status === 'Approved').length,
      pending: leaves.filter(l => l.status === 'Pending').length,
      rejected: leaves.filter(l => l.status === 'Rejected').length
    },
    employeeCount: emps.length
  });
}));

router.get('/reports/export/:type', auth, role('super_admin', 'hr', 'recruiter'), ah(async (req, res) => {
  const { type } = req.params;
  const co = req.user.company;
  const coJobIds = await Job.find({ company: co }).distinct('_id');
  let rows = [];
  if (type === 'candidates') {
    const apps = await Application.find({ job: { $in: coJobIds } }).populate('job', 'title');
    rows = [['Name', 'Email', 'Position', 'Score', 'Years Exp', 'Status', 'Skills'],
      ...apps.map(a => [a.name, a.email, a.job?.title || '', a.score, a.yrs, a.status, (a.skills || []).join('; ')])];
  } else if (type === 'employees') {
    const emps = await Employee.find({ company: co });
    rows = [['Employee ID', 'Name', 'Email', 'Department', 'Position', 'Salary (PKR)', 'Status'],
      ...emps.map(e => [e.employeeCode, e.name, e.email, e.department, e.position, e.salary, e.status])];
  } else if (type === 'attendance') {
    const att = await Attendance.find({ company: co }).populate('employee', 'name employeeCode department');
    rows = [['Date', 'Employee ID', 'Name', 'Department', 'Status', 'Check In', 'Check Out'],
      ...att.map(a => [a.date, a.employee?.employeeCode || '', a.employee?.name || '', a.employee?.department || '', a.status, a.checkIn ? new Date(a.checkIn).toLocaleTimeString() : '', a.checkOut ? new Date(a.checkOut).toLocaleTimeString() : ''])];
  } else {
    const leaves = await Leave.find({ company: co }).populate('employee', 'name employeeCode department');
    rows = [['Employee', 'Department', 'Type', 'Start', 'End', 'Days', 'Status'],
      ...leaves.map(l => [l.employee?.name || '', l.employee?.department || '', l.leaveType, l.startDate, l.endDate, l.days, l.status])];
  }
  const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="hireflow-${type}-report.csv"`);
  res.send(csv);
}));

router.get('/settings', auth, ah(async (req, res) => {
  const k = req.user?.company || 'global';
  const s = await Setting.findOneAndUpdate(
    { key: k },
    { $setOnInsert: { key: k, companyName: k } },
    { upsert: true, new: true }
  );
  const logs = await ActivityLog.find({ company: req.user.company }).sort('-createdAt').limit(50);
  res.json({ settings: s, logs });
}));

router.patch('/settings', auth, role('super_admin', 'hr'), ah(async (req, res) => {
  const k = req.user?.company || 'global';
  const s = await Setting.findOneAndUpdate(
    { key: k },
    { $set: req.body },
    { upsert: true, new: true }
  );
  await logActivity(req.user, 'Settings', 'Updated System Configuration', JSON.stringify(req.body));
  res.json(s);
}));

module.exports = router;
