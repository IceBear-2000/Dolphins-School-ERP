const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../config/database');

// Login
const login = async (req, res) => {
  try {
    const { mobile, email, password } = req.body;

    const identifier = mobile || email;
    const field = mobile ? 'mobile' : 'email';

    const result = await query(
      `SELECT
        u.id, u.name, u.email, u.mobile, u.password,
        u.status, u.school_id, u.must_change_password,
        u.failed_attempts, u.locked_until,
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
        message: 'Invalid mobile/email or password'
      });
    }

    const user = result.rows[0];

    // Account lock check
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const minutesLeft = Math.ceil((new Date(user.locked_until) - new Date()) / 60000);
      return res.status(403).json({
        success: false,
        message: `Account locked. Try again after ${minutesLeft} minute${minutesLeft !== 1 ? 's' : ''}`
      });
    }

    // User suspended/deleted check
    if (user.status === 'suspended' || user.status === 'deleted') {
      return res.status(403).json({
        success: false,
        message: 'Your account is suspended — contact admin'
      });
    }

    // School inactive check — skip for Super Admin
    if (user.role_name !== 'Super Admin' && user.school_id) {
      if (!user.school_active) {
        return res.status(403).json({
          success: false,
          message: 'Your school account is inactive — contact admin'
        });
      }
    }

    // Password check
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      const newAttempts = (user.failed_attempts || 0) + 1;
      const maxAttempts = 3;

      if (newAttempts >= maxAttempts) {
        await query(
          `UPDATE users SET failed_attempts = $1, locked_until = NOW() + INTERVAL '30 minutes' WHERE id = $2`,
          [newAttempts, user.id]
        );
        return res.status(403).json({
          success: false,
          message: 'Account locked for 30 minutes due to too many failed attempts'
        });
      }

      await query(
        'UPDATE users SET failed_attempts = $1 WHERE id = $2',
        [newAttempts, user.id]
      );
      return res.status(401).json({
        success: false,
        message: `Invalid credentials. ${maxAttempts - newAttempts} attempt${maxAttempts - newAttempts !== 1 ? 's' : ''} remaining`
      });
    }

    // Correct password — reset lock state
    await query(
      'UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login = CURRENT_TIMESTAMP WHERE id = $1',
      [user.id]
    );

    // Generate JWT token
    const token = jwt.sign(
      { id: user.id, role: user.role_name, school_id: user.school_id },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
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
      must_change_password: user.must_change_password === true,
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
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Unlock user account
const unlockUser = async (req, res) => {
  try {
    const { id } = req.params;

    const userResult = await query('SELECT id, name FROM users WHERE id = $1', [id]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    await query(
      'UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = $1',
      [id]
    );

    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [req.user.id, 'UNLOCK_USER', 'auth',
       JSON.stringify({ unlocked_user_id: id }), req.user.school_id]
    );

    res.json({ success: true, message: 'User account unlocked successfully!' });
  } catch (error) {
    console.error('unlockUser error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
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
        message: 'User not found'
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
      message: 'Internal server error'
    });
  }
};

// Change password
const changePassword = async (req, res) => {
  try {
    const { current_password, new_password } = req.body;
    const result = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    const user = result.rows[0];
    const isMatch = await bcrypt.compare(current_password, user.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }
    const hashedPassword = await bcrypt.hash(new_password, 12);
    await query(
      'UPDATE users SET password = $1, must_change_password = false, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [hashedPassword, req.user.id]
    );
    res.json({ success: true, message: 'Password changed successfully!' });
  } catch (error) {
    console.error('changePassword error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = { login, getMe, changePassword, unlockUser };
