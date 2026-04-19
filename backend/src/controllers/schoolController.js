const { query } = require('../config/database');

// Get all schools — Super Admin only
const getAllSchools = async (req, res) => {
  try {
    const result = await query(
      `SELECT id, name, address, city, state, contact_number,
              email, principal_name, affiliation_board, subscription_amount,
              logo_url, academic_year, classes_offered, is_active, created_at
       FROM schools
       ORDER BY created_at DESC`
    );
    res.json({ success: true, schools: result.rows });
  } catch (error) {
    console.error('getAllSchools error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Get a single school
const getSchool = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query(
      `SELECT id, name, address, city, state, contact_number,
              email, principal_name, affiliation_board, subscription_amount,
              logo_url, academic_year, classes_offered, is_active, created_at
       FROM schools WHERE id = $1`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'School not found' });
    }
    res.json({ success: true, school: result.rows[0] });
  } catch (error) {
    console.error('getSchool error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Create new school — Super Admin only
const createSchool = async (req, res) => {
  try {
    const {
      name, address, city, state, contact_number,
      email, principal_name, affiliation_board, subscription_amount,
      academic_year, classes_offered
    } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'School name is required' });
    }

    const result = await query(
      `INSERT INTO schools
        (name, address, city, state, contact_number, email,
         principal_name, affiliation_board, subscription_amount,
         academic_year, classes_offered)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [name, address, city, state, contact_number, email,
       principal_name, affiliation_board,
       subscription_amount || null, academic_year, classes_offered]
    );

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [req.user.id, 'CREATE_SCHOOL', 'schools',
       JSON.stringify(result.rows[0]), result.rows[0].id]
    );

    res.status(201).json({
      success: true,
      message: 'School created successfully!',
      school: result.rows[0]
    });
  } catch (error) {
    console.error('createSchool error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Update school — Super Admin only
const updateSchool = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name, address, city, state, contact_number,
      email, principal_name, affiliation_board, subscription_amount,
      academic_year, classes_offered
    } = req.body;

    // Fetch existing data first
    const oldResult = await query('SELECT * FROM schools WHERE id = $1', [id]);
    if (oldResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'School not found' });
    }

    const result = await query(
      `UPDATE schools SET
        name = COALESCE($1, name),
        address = COALESCE($2, address),
        city = COALESCE($3, city),
        state = COALESCE($4, state),
        contact_number = COALESCE($5, contact_number),
        email = COALESCE($6, email),
        principal_name = COALESCE($7, principal_name),
        affiliation_board = COALESCE($8, affiliation_board),
        subscription_amount = $9,
        academic_year = COALESCE($10, academic_year),
        classes_offered = COALESCE($11, classes_offered),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $12
       RETURNING *`,
      [name, address, city, state, contact_number, email,
       principal_name, affiliation_board,
       subscription_amount || null, academic_year,
       classes_offered, id]
    );

    // Activity log
    await query(
      `INSERT INTO activity_logs
        (user_id, action, module, old_data, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [req.user.id, 'UPDATE_SCHOOL', 'schools',
       JSON.stringify(oldResult.rows[0]),
       JSON.stringify(result.rows[0]), id]
    );

    res.json({
      success: true,
      message: 'School updated successfully!',
      school: result.rows[0]
    });
  } catch (error) {
    console.error('updateSchool error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Toggle school status — Super Admin only
const toggleSchoolStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const schoolResult = await query(
      'SELECT * FROM schools WHERE id = $1', [id]
    );

    if (schoolResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'School not found' });
    }

    const currentStatus = schoolResult.rows[0].is_active;
    const newStatus = !currentStatus;

    const result = await query(
      `UPDATE schools SET is_active = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 RETURNING *`,
      [newStatus, id]
    );

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [req.user.id,
       newStatus ? 'SCHOOL_ACTIVATED' : 'SCHOOL_DEACTIVATED',
       'schools',
       JSON.stringify({ is_active: currentStatus }),
       JSON.stringify({ is_active: newStatus }),
       id]
    );

    res.json({
      success: true,
      message: newStatus ? 'School activated successfully!' : 'School deactivated successfully!',
      school: result.rows[0]
    });
  } catch (error) {
    console.error('toggleSchoolStatus error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = {
  getAllSchools,
  getSchool,
  createSchool,
  updateSchool,
  toggleSchoolStatus
};
