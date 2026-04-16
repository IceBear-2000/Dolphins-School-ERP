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

// Role check middleware
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role_name)) {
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

module.exports = { protect, authorize, superAdminOnly };
