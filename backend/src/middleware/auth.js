const jwt = require('jsonwebtoken');
const { query } = require('../config/database');

const protect = async (req, res, next) => {
  try {
    let token;

    // Extract token from header
    if (req.headers.authorization &&
        req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Please login first'
      });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Find user
    const result = await query(
      `SELECT
        u.id, u.name, u.email, u.mobile, u.status, u.school_id,
        r.name as role_name, r.is_fixed,
        s.is_active as school_active
       FROM users u
       JOIN roles r ON u.role_id = r.id
       LEFT JOIN schools s ON u.school_id = s.id
       WHERE u.id = $1`,
      [decoded.id]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }

    const user = result.rows[0];

    // Status check
    if (user.status === 'suspended' || user.status === 'deleted') {
      return res.status(403).json({
        success: false,
        message: 'Account is suspended'
      });
    }

    // School active check
    if (user.role_name !== 'Super Admin' && user.school_id) {
      if (!user.school_active) {
        return res.status(403).json({
          success: false,
          message: 'School is inactive'
        });
      }
    }

    req.user = user;
    next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid token — please login again'
    });
  }
};

// Role and Permission check middleware
const authorize = (...args) => {
  return async (req, res, next) => {
    if (req.user.role_name === 'Super Admin') return next();

    // If 2 args and second is one of these actions, it's a permission check (module, action)
    const actions = ['view', 'create', 'edit', 'delete', 'print', 'issue'];
    if (args.length === 2 && actions.includes(args[1])) {
      const [module, action] = args;
      try {
        const result = await query(
          `SELECT p.id FROM permissions p
           LEFT JOIN role_permissions rp ON p.id = rp.permission_id
           LEFT JOIN users u ON u.role_id = rp.role_id
           LEFT JOIN user_permissions up ON p.id = up.permission_id AND up.user_id = u.id AND up.is_active = true AND (up.valid_till IS NULL OR up.valid_till > CURRENT_TIMESTAMP)
           WHERE u.id = $1 AND p.module = $2 AND p.action = $3
           AND (rp.permission_id IS NOT NULL OR up.id IS NOT NULL)`,
          [req.user.id, module, action]
        );

        if (result.rows.length > 0) return next();
        return res.status(403).json({ 
          success: false, 
          message: `Access denied: missing ${module}:${action} permission` 
        });
      } catch (error) {
        console.error('Permission check error:', error);
        return res.status(500).json({ success: false, message: 'Internal server error' });
      }
    }

    // Otherwise, treat args as list of allowed roles
    if (!args.includes(req.user.role_name)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }
    next();
  };
};

// Super Admin only
const superAdminOnly = (req, res, next) => {
  if (req.user.role_name !== 'Super Admin') {
    return res.status(403).json({
      success: false,
      message: 'Super Admin access only'
    });
  }
  next();
};

module.exports = { protect, authenticate: protect, authorize, superAdminOnly };
