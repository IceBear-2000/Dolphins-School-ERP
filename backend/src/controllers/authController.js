const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../config/database');

// Login
const login = async (req, res) => {
  try {
    const { mobile, email, password } = req.body;

    // Mobile ya email se dhundho
    const identifier = mobile || email;
    const field = mobile ? 'mobile' : 'email';

    // User dhundho with role
    const result = await query(
      `SELECT 
        u.id, u.name, u.email, u.mobile, u.password, 
        u.status, u.school_id,
        r.name as role_name, r.is_fixed,
        s.name as school_name, s.is_active as school_active
       FROM users u
       JOIN roles r ON u.role_id = r.id
       LEFT JOIN schools s ON u.school_id = s.id
       WHERE u.${field} = $1`,
      [identifier]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ 
        success: false,
        message: 'Mobile/Email ya password galat hai' 
      });
    }

    const user = result.rows[0];

    // User suspended check
    if (user.status === 'suspended' || user.status === 'deleted') {
      return res.status(403).json({ 
        success: false,
        message: 'Aapka account suspended hai — admin se contact karo' 
      });
    }

    // School inactive check — Super Admin ko nahi
    if (user.role_name !== 'Super Admin' && user.school_id) {
      if (!user.school_active) {
        return res.status(403).json({ 
          success: false,
          message: 'Aapki school ka account inactive hai — admin se contact karo' 
        });
      }
    }

    // Password check
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ 
        success: false,
        message: 'Mobile/Email ya password galat hai' 
      });
    }

    // JWT token banao
    const token = jwt.sign(
      { 
        id: user.id, 
        role: user.role_name,
        school_id: user.school_id 
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    // Last login update karo
    await query(
      'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1',
      [user.id]
    );

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, school_id, ip_address)
       VALUES ($1, $2, $3, $4, $5)`,
      [user.id, 'LOGIN', 'auth', user.school_id, req.ip]
    );

    res.json({
      success: true,
      message: 'Login successful!',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role_name,
        school_id: user.school_id,
        school_name: user.school_name
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Server error' 
    });
  }
};

// Get current user
const getMe = async (req, res) => {
  try {
    const result = await query(
      `SELECT 
        u.id, u.name, u.email, u.mobile, u.status,
        r.name as role_name,
        s.name as school_name
       FROM users u
       JOIN roles r ON u.role_id = r.id
       LEFT JOIN schools s ON u.school_id = s.id
       WHERE u.id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ 
        success: false,
        message: 'User nahi mila' 
      });
    }

    res.json({ 
      success: true,
      user: result.rows[0] 
    });

  } catch (error) {
    console.error('GetMe error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Server error' 
    });
  }
};

module.exports = { login, getMe };