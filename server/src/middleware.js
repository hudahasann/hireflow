const jwt = require('jsonwebtoken');
const { User, ActivityLog } = require('./models');

const ah = fn => (req, res, next) => fn(req, res, next).catch(next);

const auth = ah(async (req, res, next) => {
  try {
    const raw = req.headers.authorization || '';
    const token = raw.startsWith('Bearer ') ? raw.slice(7) : (req.query.token || '');
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(id);
    if (!req.user || req.user.active === false) throw new Error();
    next();
  } catch (_) {
    res.status(401).json({ error: 'Please sign in again.' });
  }
});

const role = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized.' });
  if (req.user.role === 'super_admin' || roles.includes(req.user.role)) return next();
  return res.status(403).json({ error: 'Access denied for role: ' + req.user.role });
};

const logActivity = async (user, moduleName, action, details = '') => {
  try {
    await ActivityLog.create({
      company: user?.company || 'HireFlow Corp',
    actor: user?._id,
      actorName: user?.name || 'System',
      actorRole: user?.role || 'system',
      module: moduleName,
      action,
      details
    });
  } catch (_) {}
};

module.exports = { ah, auth, role, logActivity };
