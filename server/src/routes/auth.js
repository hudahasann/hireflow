const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User, Employee } = require('../models');
const { ah, auth, role, logActivity } = require('../middleware');

const token = u => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const pub = u => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  company: u.company,
  department: u.department,
  position: u.position,
  phone: u.phone,
  active: u.active,
  permissions: u.permissions
});

router.post('/register', ah(async (req, res) => {
  const { name, email, password, role: userRole, company, department, position } = req.body;
  if (!name?.trim() || !/^\S+@\S+\.\S+$/.test(email || '')) return res.status(400).json({ error: 'Enter your name and a valid email.' });
  if ((password || '').length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  if (await User.findOne({ email: email.toLowerCase() })) return res.status(409).json({ error: 'An account with this email already exists. Sign in instead.' });

  const allowedRoles = ['super_admin', 'hr', 'recruiter', 'employee', 'cand'];
  const assignedRole = allowedRoles.includes(userRole) ? userRole : 'cand';
  if (['super_admin', 'hr', 'recruiter'].includes(assignedRole) && !company?.trim()) {
    return res.status(400).json({ error: 'Enter your company or organization name.' });
  }

  const u = await User.create({
    name: name.trim(),
    email: email.toLowerCase(),
    hash: await bcrypt.hash(password, 12),
    role: assignedRole,
    company: req.user?.company || company?.trim() || 'HireFlow Corp',
    department: department?.trim() || (assignedRole === 'employee' ? 'Operations' : 'Human Resources'),
    position: position?.trim() || ''
  });

  if (assignedRole === 'employee') {
    const count = await Employee.countDocuments();
    await Employee.create({
      company: u.company,
      user: u._id,
      employeeCode: 'EMP-' + String(1001 + count),
      name: u.name,
      email: u.email,
      department: u.department,
      position: u.position || 'Associate',
      status: 'Active',
      history: [{ action: 'Onboarded', details: 'Employee account registered', by: u.name }]
    });
  }

  await logActivity(u, 'Auth', 'User Registered', `${u.name} (${u.role})`);
  res.json({ user: pub(u), token: token(u) });
}));

router.post('/login', ah(async (req, res) => {
  const u = await User.findOne({ email: (req.body.email || '').toLowerCase() });
  if (!u || !(await bcrypt.compare(req.body.password || '', u.hash)))
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  if (u.active === false) return res.status(403).json({ error: 'Account deactivated by administrator.' });
  await logActivity(u, 'Auth', 'User Signed In', u.email);
  res.json({ user: pub(u), token: token(u) });
}));

router.get('/me', auth, (req, res) => res.json({ user: pub(req.user) }));

router.patch('/profile', auth, ah(async (req, res) => {
  const { name, phone, department, position, company } = req.body;
  if (name?.trim()) req.user.name = name.trim();
  if (phone !== undefined) req.user.phone = phone;
  if (department !== undefined) req.user.department = department;
  if (position !== undefined) req.user.position = position;
  if (company?.trim() && ['super_admin', 'hr'].includes(req.user.role)) req.user.company = company.trim();
  await req.user.save();
  await logActivity(req.user, 'Settings', 'Profile Updated', req.user.email);
  res.json({ user: pub(req.user) });
}));

router.patch('/password', auth, ah(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!(await bcrypt.compare(currentPassword || '', req.user.hash)))
    return res.status(400).json({ error: 'Current password is incorrect.' });
  if ((newPassword || '').length < 8)
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  req.user.hash = await bcrypt.hash(newPassword, 12);
  await req.user.save();
  await logActivity(req.user, 'Security', 'Password Changed', req.user.email);
  res.json({ ok: true });
}));

router.get('/users', auth, role('super_admin', 'hr'), ah(async (req, res) => {
  const users = await User.find({ company: req.user.company }).select('-hash').sort('-createdAt');
  res.json(users);
}));

router.post('/users', auth, role('super_admin', 'hr'), ah(async (req, res) => {
  const { name, email, password, role: newRole, department, position } = req.body;
  if (newRole === 'super_admin' && req.user.role !== 'super_admin') return res.status(403).json({ error: 'Only Super Admin can assign Super Admin role.' });
  if (!name?.trim() || !email?.trim() || (password || '').length < 8)
    return res.status(400).json({ error: 'Name, valid email, and 8+ character password are required.' });
  if (await User.findOne({ email: email.toLowerCase() }))
    return res.status(409).json({ error: 'Email already exists.' });
  const u = await User.create({
    name: name.trim(),
    email: email.toLowerCase(),
    hash: await bcrypt.hash(password, 12),
    role: newRole || 'recruiter',
    company: req.user.company,
    department: department || 'Operations',
    position: position || ''
  });
  await logActivity(req.user, 'Settings', 'Created User', `${u.name} (${u.role})`);
  res.json(pub(u));
}));

router.patch('/users/:id', auth, role('super_admin'), ah(async (req, res) => {
  const u = await User.findOne({ _id: req.params.id, company: req.user.company });
  if (!u) return res.status(404).json({ error: 'User not found.' });
  if (req.body.role) u.role = req.body.role;
  if (req.body.active !== undefined) u.active = req.body.active;
  if (req.body.permissions) u.permissions = { ...u.permissions, ...req.body.permissions };
  if (req.body.department) u.department = req.body.department;
  await u.save();
  await logActivity(req.user, 'Settings', 'Updated User Role/Permissions', `${u.email} -> ${u.role}`);
  res.json(pub(u));
}));

module.exports = router;


