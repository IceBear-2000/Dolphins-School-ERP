const { query } = require('../config/database');

// Sab roles dekho
const getAllRoles = async (req, res) => {
  try {
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const { school_id } = req.query;

    let queryText = `
      SELECT r.id, r.name, r.is_fixed, r.created_at,
             array_agg(DISTINCT rs.school_id) as school_ids,
             array_agg(DISTINCT s.name) as school_names
      FROM roles r
      LEFT JOIN role_schools rs ON r.id = rs.role_id
      LEFT JOIN schools s ON rs.school_id = s.id
      GROUP BY r.id
      ORDER BY r.is_fixed DESC, r.created_at ASC
    `;

    const result = await query(queryText);
    res.json({ success: true, roles: result.rows });
  } catch (error) {
    console.error('getAllRoles error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Naya role banao — Super Admin only
const createRole = async (req, res) => {
  try {
    const { name, school_ids } = req.body;

    if (!name) {
      return res.status(400).json({ 
        success: false, 
        message: 'Role name is required' 
      });
    }

    // Check duplicate
    const existing = await query(
      'SELECT id FROM roles WHERE LOWER(name) = LOWER($1)', [name]
    );
    if (existing.rows.length > 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Role already exists' 
      });
    }

    // Role banao
    const result = await query(
      `INSERT INTO roles (name, is_fixed, created_by)
       VALUES ($1, false, $2)
       RETURNING *`,
      [name, req.user.id]
    );

    const newRole = result.rows[0];

    // School assignment
    if (school_ids && school_ids.length > 0) {
      for (const schoolId of school_ids) {
        await query(
          `INSERT INTO role_schools (role_id, school_id) VALUES ($1, $2)`,
          [newRole.id, schoolId]
        );
      }
    }

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data)
       VALUES ($1, $2, $3, $4)`,
      [req.user.id, 'CREATE_ROLE', 'roles', JSON.stringify(newRole)]
    );

    res.status(201).json({
      success: true,
      message: 'Role created successfully!',
      role: newRole
    });
  } catch (error) {
    console.error('createRole error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Role update karo — Super Admin only
const updateRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, school_ids } = req.body;

    const roleResult = await query('SELECT * FROM roles WHERE id = $1', [id]);
    if (roleResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Role not found' });
    }

    const role = roleResult.rows[0];

    // Fixed role ka naam nahi badal sakte
    if (role.is_fixed) {
      return res.status(403).json({ 
        success: false, 
        message: 'Cannot modify fixed roles' 
      });
    }

    const result = await query(
      `UPDATE roles SET name = $1 WHERE id = $2 RETURNING *`,
      [name || role.name, id]
    );

    // School assignments update karo
    if (school_ids !== undefined) {
      await query('DELETE FROM role_schools WHERE role_id = $1', [id]);
      for (const schoolId of school_ids) {
        await query(
          `INSERT INTO role_schools (role_id, school_id) VALUES ($1, $2)`,
          [id, schoolId]
        );
      }
    }

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, new_data)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'UPDATE_ROLE', 'roles',
       JSON.stringify(role), JSON.stringify(result.rows[0])]
    );

    res.json({
      success: true,
      message: 'Role updated successfully!',
      role: result.rows[0]
    });
  } catch (error) {
    console.error('updateRole error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Role delete karo — Super Admin only
const deleteRole = async (req, res) => {
  try {
    const { id } = req.params;

    const roleResult = await query('SELECT * FROM roles WHERE id = $1', [id]);
    if (roleResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Role not found' });
    }

    const role = roleResult.rows[0];

    // Fixed role delete nahi kar sakte
    if (role.is_fixed) {
      return res.status(403).json({ 
        success: false, 
        message: 'Cannot delete fixed roles' 
      });
    }

    // Check — koi user is role pe toh nahi
    const usersWithRole = await query(
      'SELECT COUNT(*) as count FROM users WHERE role_id = $1 AND status != $2',
      [id, 'deleted']
    );

    if (parseInt(usersWithRole.rows[0].count) > 0) {
      return res.status(400).json({ 
        success: false, 
        message: `Cannot delete role — ${usersWithRole.rows[0].count} user(s) assigned to this role. Reassign them first.` 
      });
    }

    // Role schools delete karo
    await query('DELETE FROM role_schools WHERE role_id = $1', [id]);
    await query('DELETE FROM role_permissions WHERE role_id = $1', [id]);
    await query('DELETE FROM roles WHERE id = $1', [id]);

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data)
       VALUES ($1,$2,$3,$4)`,
      [req.user.id, 'DELETE_ROLE', 'roles', JSON.stringify(role)]
    );

    res.json({ success: true, message: 'Role deleted successfully!' });
  } catch (error) {
    console.error('deleteRole error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Role ki permissions dekho
const getRolePermissions = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await query(
      `SELECT p.id, p.module, p.action, p.description
       FROM permissions p
       JOIN role_permissions rp ON p.id = rp.permission_id
       WHERE rp.role_id = $1`,
      [id]
    );

    res.json({ success: true, permissions: result.rows });
  } catch (error) {
    console.error('getRolePermissions error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Role ko permissions assign karo
const assignRolePermissions = async (req, res) => {
  try {
    const { id } = req.params;
    const { permission_ids } = req.body;

    if (!permission_ids || permission_ids.length === 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Permission IDs are required' 
      });
    }

    // Purani permissions hataao
    await query('DELETE FROM role_permissions WHERE role_id = $1', [id]);

    // Nayi permissions add karo
    for (const permId of permission_ids) {
      await query(
        `INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2)`,
        [id, permId]
      );
    }

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data)
       VALUES ($1,$2,$3,$4)`,
      [req.user.id, 'ASSIGN_ROLE_PERMISSIONS', 'roles',
       JSON.stringify({ role_id: id, permission_ids })]
    );

    res.json({ success: true, message: 'Permissions assigned successfully!' });
  } catch (error) {
    console.error('assignRolePermissions error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = {
  getAllRoles,
  createRole,
  updateRole,
  deleteRole,
  getRolePermissions,
  assignRolePermissions
};