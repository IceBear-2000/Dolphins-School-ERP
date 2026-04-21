const bcrypt = require('bcryptjs');
const { query } = require('../config/database');

// Get all users
const getAllUsers = async (req, res) => {
  try {
    const isSuperAdmin = req.user.role_name === 'Super Admin';

    let queryText = `
      SELECT u.id, u.name, u.email, u.mobile, u.status,
             u.delete_requested, u.last_login, u.created_at,
             u.photo,
             r.name as role_name, r.id as role_id,
             s.name as school_name, s.id as school_id
      FROM users u
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN schools s ON u.school_id = s.id
      WHERE u.status != 'deleted'
    `;

    const params = [];

    // Branch Admin can only view users from their own school
    if (!isSuperAdmin) {
      params.push(req.user.school_id);
      queryText += ` AND u.school_id = $${params.length}`;
    }

    queryText += ` ORDER BY u.created_at DESC`;

    const result = await query(queryText, params);
    res.json({ success: true, users: result.rows });
  } catch (error) {
    console.error('getAllUsers error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Get a single user
const getUser = async (req, res) => {
  try {
    const { id } = req.params;
    const isSuperAdmin = req.user.role_name === 'Super Admin';

    const result = await query(
      `SELECT u.id, u.name, u.email, u.mobile, u.status,
              u.delete_requested, u.last_login, u.created_at,
              r.name as role_name, r.id as role_id,
              s.name as school_name, s.id as school_id
       FROM users u
       JOIN roles r ON u.role_id = r.id
       LEFT JOIN schools s ON u.school_id = s.id
       WHERE u.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const user = result.rows[0];

    // Branch Admin can only view users from their own school
    if (!isSuperAdmin && user.school_id !== req.user.school_id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    res.json({ success: true, user });
  } catch (error) {
    console.error('getUser error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Create new user
const createUser = async (req, res) => {
  try {
    const { name, email, mobile, role_id, school_id, photo } = req.body;
    const isSuperAdmin = req.user.role_name === 'Super Admin';

    if (!name || !mobile || !role_id) {
      return res.status(400).json({
        success: false,
        message: 'Name, mobile and role are required'
      });
    }

    // Branch Admin can only create users in their own school
    const assignedSchoolId = isSuperAdmin ? school_id : req.user.school_id;

    // Auto-generate password
    const tempPassword = 'School@' + Math.random().toString(36).slice(-6).toUpperCase();
    const hashedPassword = await bcrypt.hash(tempPassword, 12);

    const result = await query(
      `INSERT INTO users (name, email, mobile, password, role_id, school_id, created_by, photo, must_change_password)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
       RETURNING id, name, email, mobile, status`,
      [name, email || null, mobile, hashedPassword, role_id, assignedSchoolId, req.user.id, photo || null]
    );

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [req.user.id, 'CREATE_USER', 'users',
       JSON.stringify(result.rows[0]), assignedSchoolId]
    );

    res.status(201).json({
      success: true,
      message: 'User created successfully!',
      user: result.rows[0],
      temp_password: tempPassword,
      note: 'Send this password to the user via email/SMS — they must change it after first login'
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({
        success: false,
        message: 'Mobile or email already registered'
      });
    }
    console.error('createUser error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Suspend user
const suspendUser = async (req, res) => {
  try {
    const { id } = req.params;
    const isSuperAdmin = req.user.role_name === 'Super Admin';

    const userResult = await query('SELECT * FROM users WHERE id = $1', [id]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const targetUser = userResult.rows[0];

    // Cannot suspend Super Admin
    const roleResult = await query('SELECT name FROM roles WHERE id = $1', [targetUser.role_id]);
    if (roleResult.rows[0]?.name === 'Super Admin') {
      return res.status(403).json({ success: false, message: 'Cannot suspend Super Admin' });
    }

    // Branch Admin can only suspend users from their own school
    if (!isSuperAdmin && targetUser.school_id !== req.user.school_id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const result = await query(
      `UPDATE users SET status = 'suspended', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 RETURNING id, name, status`,
      [id]
    );

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [req.user.id, 'SUSPEND_USER', 'users',
       JSON.stringify({ status: targetUser.status }),
       JSON.stringify({ status: 'suspended' }),
       targetUser.school_id]
    );

    res.json({ success: true, message: 'User suspended successfully!', user: result.rows[0] });
  } catch (error) {
    console.error('suspendUser error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Activate user
const activateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const isSuperAdmin = req.user.role_name === 'Super Admin';

    const userResult = await query('SELECT * FROM users WHERE id = $1', [id]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const targetUser = userResult.rows[0];

    if (!isSuperAdmin && targetUser.school_id !== req.user.school_id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const result = await query(
      `UPDATE users SET status = 'active', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 RETURNING id, name, status`,
      [id]
    );

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [req.user.id, 'ACTIVATE_USER', 'users',
       JSON.stringify({ status: targetUser.status }),
       JSON.stringify({ status: 'active' }),
       targetUser.school_id]
    );

    res.json({ success: true, message: 'User activated successfully!', user: result.rows[0] });
  } catch (error) {
    console.error('activateUser error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Delete request — submitted by Branch Admin
const requestDeleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const isSuperAdmin = req.user.role_name === 'Super Admin';

    const userResult = await query('SELECT * FROM users WHERE id = $1', [id]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const targetUser = userResult.rows[0];

    // Cannot submit delete request for Super Admin
    const roleResult = await query('SELECT name FROM roles WHERE id = $1', [targetUser.role_id]);
    if (roleResult.rows[0]?.name === 'Super Admin') {
      return res.status(403).json({ success: false, message: 'Cannot delete Super Admin' });
    }

    if (!isSuperAdmin && targetUser.school_id !== req.user.school_id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    // Suspend and mark delete request
    await query(
      `UPDATE users SET
        status = 'suspended',
        delete_requested = true,
        delete_requested_by = $1,
        delete_requested_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [req.user.id, id]
    );

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'DELETE_REQUEST', 'users',
       JSON.stringify({ user_id: id, requested_by: req.user.id }),
       targetUser.school_id]
    );

    res.json({
      success: true,
      message: 'Delete request sent — awaiting Super Admin approval'
    });
  } catch (error) {
    console.error('requestDeleteUser error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Delete approve — Super Admin only
const approveDeleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    const userResult = await query(
      'SELECT * FROM users WHERE id = $1 AND delete_requested = true', [id]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Delete request not found'
      });
    }

    // Mark status as deleted — data is preserved
    await query(
      `UPDATE users SET
        status = 'deleted',
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [id]
    );

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'DELETE_APPROVED', 'users',
       JSON.stringify({ user_id: id, approved_by: req.user.id }),
       userResult.rows[0].school_id]
    );

    res.json({
      success: true,
      message: 'User deleted successfully. Logs preserved.'
    });
  } catch (error) {
    console.error('approveDeleteUser error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Delete reject — Super Admin only
const rejectDeleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    const userResult = await query(
      'SELECT * FROM users WHERE id = $1 AND delete_requested = true', [id]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Delete request not found'
      });
    }

    // Reactivate user
    await query(
      `UPDATE users SET
        status = 'active',
        delete_requested = false,
        delete_requested_by = NULL,
        delete_requested_at = NULL,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [id]
    );

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'DELETE_REJECTED', 'users',
       JSON.stringify({ user_id: id, rejected_by: req.user.id }),
       userResult.rows[0].school_id]
    );

    res.json({
      success: true,
      message: 'Delete request rejected — user reactivated!'
    });
  } catch (error) {
    console.error('rejectDeleteUser error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Update user
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, mobile, role_id, school_id, photo } = req.body;
    const isSuperAdmin = req.user.role_name === 'Super Admin';

    const userResult = await query('SELECT * FROM users WHERE id = $1', [id]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const targetUser = userResult.rows[0];

    if (!isSuperAdmin && targetUser.school_id !== req.user.school_id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const result = await query(
      `UPDATE users SET
        name = COALESCE($1, name),
        email = COALESCE($2, email),
        mobile = COALESCE($3, mobile),
        role_id = COALESCE($4, role_id),
        school_id = COALESCE($5, school_id),
        photo = CASE WHEN $6::text IS NOT NULL THEN $6::text ELSE photo END,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $7
       RETURNING id, name, email, mobile, status`,
      [name, email || null, mobile, role_id, school_id, photo || null, id]
    );

    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [req.user.id, 'UPDATE_USER', 'users',
       JSON.stringify(targetUser),
       JSON.stringify(result.rows[0]),
       targetUser.school_id]
    );

    res.json({ success: true, message: 'User updated successfully!', user: result.rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({ success: false, message: 'Mobile or email already registered' });
    }
    console.error('updateUser error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Delete requests list — Super Admin only
const getDeleteRequests = async (req, res) => {
  try {
    const result = await query(
      `SELECT u.id, u.name, u.email, u.mobile,
              u.delete_requested_at,
              r.name as role_name,
              s.name as school_name,
              req.name as requested_by_name
       FROM users u
       JOIN roles r ON u.role_id = r.id
       LEFT JOIN schools s ON u.school_id = s.id
       LEFT JOIN users req ON u.delete_requested_by = req.id
       WHERE u.delete_requested = true
       ORDER BY u.delete_requested_at DESC`
    );
    res.json({ success: true, requests: result.rows });
  } catch (error) {
    console.error('getDeleteRequests error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = {
  getAllUsers,
  getUser,
  createUser,
  updateUser,
  suspendUser,
  activateUser,
  requestDeleteUser,
  approveDeleteUser,
  rejectDeleteUser,
  getDeleteRequests
};
