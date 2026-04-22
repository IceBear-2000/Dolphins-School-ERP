const { query } = require('../config/database');

const getActivityLogs = async (req, res) => {
  try {
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const { page = 1, limit = 20, module, school_id, action, user_id } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const params = [];
    const conditions = [];

    // Branch Admin can only see logs for their own school
    if (!isSuperAdmin) {
      params.push(req.user.school_id);
      conditions.push(`al.school_id = $${params.length}`);
    } else if (school_id) {
      params.push(school_id);
      conditions.push(`al.school_id = $${params.length}`);
    }

    if (module) {
      params.push(module);
      conditions.push(`al.module = $${params.length}`);
    }

    if (action) {
      params.push(`%${action.toUpperCase()}%`);
      conditions.push(`al.action ILIKE $${params.length}`);
    }

    if (user_id) {
      params.push(user_id);
      conditions.push(`al.user_id = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await query(
      `SELECT COUNT(*) FROM activity_logs al ${where}`,
      params
    );
    const total = parseInt(countResult.rows[0].count);

    const dataParams = [...params, parseInt(limit), offset];
    const result = await query(
      `SELECT al.id, al.action, al.module, al.ip_address, al.created_at,
              al.old_data, al.new_data,
              u.name as user_name, u.email as user_email,
              r.name as user_role,
              s.name as school_name
       FROM activity_logs al
       LEFT JOIN users u ON al.user_id = u.id
       LEFT JOIN roles r ON u.role_id = r.id
       LEFT JOIN schools s ON al.school_id = s.id
       ${where}
       ORDER BY al.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    res.json({ success: true, logs: result.rows, total, page: parseInt(page) });
  } catch (error) {
    console.error('getActivityLogs error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = { getActivityLogs };
