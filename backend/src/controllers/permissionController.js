const { query } = require('../config/database');

// Sab permissions dekho
const getAllPermissions = async (req, res) => {
  try {
    const result = await query(
      `SELECT id, module, action, description 
       FROM permissions 
       ORDER BY module, action`
    );
    res.json({ success: true, permissions: result.rows });
  } catch (error) {
    console.error('getAllPermissions error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// User ko custom permission do
const grantUserPermission = async (req, res) => {
  try {
    const { user_id, permission_id, valid_till, reason } = req.body;
    const isSuperAdmin = req.user.role_name === 'Super Admin';

    if (!user_id || !permission_id) {
      return res.status(400).json({ 
        success: false, 
        message: 'User ID and Permission ID are required' 
      });
    }

    // Target user check karo
    const userResult = await query(
      'SELECT * FROM users WHERE id = $1', [user_id]
    );
    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const targetUser = userResult.rows[0];

    // Branch Admin sirf apni school ke user ko permission de sakta hai
    if (!isSuperAdmin && targetUser.school_id !== req.user.school_id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    // Check — kya granting user ke paas yeh permission hai
    if (!isSuperAdmin) {
      const grantorPermission = await query(
        `SELECT up.id FROM user_permissions up
         WHERE up.user_id = $1 
         AND up.permission_id = $2 
         AND up.is_active = true
         AND (up.valid_till IS NULL OR up.valid_till > CURRENT_TIMESTAMP)`,
        [req.user.id, permission_id]
      );

      const rolePermission = await query(
        `SELECT rp.id FROM role_permissions rp
         JOIN users u ON u.role_id = rp.role_id
         WHERE u.id = $1 AND rp.permission_id = $2`,
        [req.user.id, permission_id]
      );

      if (grantorPermission.rows.length === 0 && rolePermission.rows.length === 0) {
        return res.status(403).json({ 
          success: false, 
          message: 'You cannot grant a permission you do not have' 
        });
      }
    }

    // Permission already exists check
    const existing = await query(
      `SELECT id FROM user_permissions 
       WHERE user_id = $1 AND permission_id = $2 AND is_active = true`,
      [user_id, permission_id]
    );

    if (existing.rows.length > 0) {
      // Update valid_till
      await query(
        `UPDATE user_permissions SET 
          valid_till = $1, 
          reason = $2,
          granted_by = $3
         WHERE user_id = $4 AND permission_id = $5 AND is_active = true`,
        [valid_till || null, reason, req.user.id, user_id, permission_id]
      );
    } else {
      // Naya permission insert karo
      await query(
        `INSERT INTO user_permissions 
          (user_id, permission_id, granted_by, valid_till, reason)
         VALUES ($1, $2, $3, $4, $5)`,
        [user_id, permission_id, req.user.id, valid_till || null, reason]
      );
    }

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'GRANT_PERMISSION', 'permissions',
       JSON.stringify({ user_id, permission_id, valid_till, reason }),
       targetUser.school_id]
    );

    res.json({ 
      success: true, 
      message: 'Permission granted successfully!' 
    });
  } catch (error) {
    console.error('grantUserPermission error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// User ki permission wapas lo
const revokeUserPermission = async (req, res) => {
  try {
    const { user_id, permission_id } = req.body;
    const isSuperAdmin = req.user.role_name === 'Super Admin';

    const userResult = await query(
      'SELECT * FROM users WHERE id = $1', [user_id]
    );
    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const targetUser = userResult.rows[0];

    if (!isSuperAdmin && targetUser.school_id !== req.user.school_id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    await query(
      `UPDATE user_permissions SET is_active = false
       WHERE user_id = $1 AND permission_id = $2`,
      [user_id, permission_id]
    );

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'REVOKE_PERMISSION', 'permissions',
       JSON.stringify({ user_id, permission_id }),
       targetUser.school_id]
    );

    res.json({ 
      success: true, 
      message: 'Permission revoked successfully!' 
    });
  } catch (error) {
    console.error('revokeUserPermission error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// User ki sab permissions dekho
const getUserPermissions = async (req, res) => {
  try {
    const { id } = req.params;
    const isSuperAdmin = req.user.role_name === 'Super Admin';

    const userResult = await query('SELECT * FROM users WHERE id = $1', [id]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (!isSuperAdmin && userResult.rows[0].school_id !== req.user.school_id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    // Role permissions
    const rolePerms = await query(
      `SELECT p.id, p.module, p.action, p.description, 'role' as type
       FROM permissions p
       JOIN role_permissions rp ON p.id = rp.permission_id
       JOIN users u ON u.role_id = rp.role_id
       WHERE u.id = $1`,
      [id]
    );

    // Custom permissions
    const customPerms = await query(
      `SELECT p.id, p.module, p.action, p.description, 
              'custom' as type,
              up.valid_till, up.reason,
              up.granted_by,
              u.name as granted_by_name
       FROM permissions p
       JOIN user_permissions up ON p.id = up.permission_id
       LEFT JOIN users u ON up.granted_by = u.id
       WHERE up.user_id = $1 
       AND up.is_active = true
       AND (up.valid_till IS NULL OR up.valid_till > CURRENT_TIMESTAMP)`,
      [id]
    );

    res.json({ 
      success: true, 
      role_permissions: rolePerms.rows,
      custom_permissions: customPerms.rows
    });
  } catch (error) {
    console.error('getUserPermissions error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Expired permissions cleanup
const cleanupExpiredPermissions = async (req, res) => {
  try {
    const result = await query(
      `UPDATE user_permissions SET is_active = false
       WHERE valid_till < CURRENT_TIMESTAMP AND is_active = true
       RETURNING id`
    );

    res.json({ 
      success: true, 
      message: `${result.rowCount} expired permission(s) cleaned up` 
    });
  } catch (error) {
    console.error('cleanupExpiredPermissions error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = {
  getAllPermissions,
  grantUserPermission,
  revokeUserPermission,
  getUserPermissions,
  cleanupExpiredPermissions
};