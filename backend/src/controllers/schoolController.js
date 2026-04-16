const { query } = require('../config/database');

// Sab schools dekho — Super Admin only
const getAllSchools = async (req, res) => {
  try {
    const result = await query(
      `SELECT id, name, address, city, state, contact_number, 
              email, principal_name, affiliation_board, logo_url,
              academic_year, classes_offered, is_active, created_at
       FROM schools 
       ORDER BY created_at DESC`
    );
    res.json({ success: true, schools: result.rows });
  } catch (error) {
    console.error('getAllSchools error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// Ek school dekho
const getSchool = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query(
      `SELECT id, name, address, city, state, contact_number,
              email, principal_name, affiliation_board, logo_url,
              academic_year, classes_offered, is_active, created_at
       FROM schools WHERE id = $1`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'School nahi mili' });
    }
    res.json({ success: true, school: result.rows[0] });
  } catch (error) {
    console.error('getSchool error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// Naya school banao — Super Admin only
const createSchool = async (req, res) => {
  try {
    const {
      name, address, city, state, contact_number,
      email, principal_name, affiliation_board,
      academic_year, classes_offered
    } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'School name zaroori hai' });
    }

    const result = await query(
      `INSERT INTO schools 
        (name, address, city, state, contact_number, email, 
         principal_name, affiliation_board, academic_year, classes_offered)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [name, address, city, state, contact_number, email,
       principal_name, affiliation_board, academic_year, classes_offered]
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
      message: 'School ban gayi!',
      school: result.rows[0]
    });
  } catch (error) {
    console.error('createSchool error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// School update karo — Super Admin only
const updateSchool = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name, address, city, state, contact_number,
      email, principal_name, affiliation_board,
      academic_year, classes_offered
    } = req.body;

    // Pehle purana data lo
    const oldResult = await query('SELECT * FROM schools WHERE id = $1', [id]);
    if (oldResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'School nahi mili' });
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
        academic_year = COALESCE($9, academic_year),
        classes_offered = COALESCE($10, classes_offered),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $11
       RETURNING *`,
      [name, address, city, state, contact_number, email,
       principal_name, affiliation_board, academic_year, 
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
      message: 'School update ho gayi!',
      school: result.rows[0]
    });
  } catch (error) {
    console.error('updateSchool error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// School active/inactive karo — Super Admin only
const toggleSchoolStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const schoolResult = await query(
      'SELECT * FROM schools WHERE id = $1', [id]
    );

    if (schoolResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'School nahi mili' });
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
      message: newStatus ? 'School active ho gayi!' : 'School inactive ho gayi!',
      school: result.rows[0]
    });
  } catch (error) {
    console.error('toggleSchoolStatus error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = {
  getAllSchools,
  getSchool,
  createSchool,
  updateSchool,
  toggleSchoolStatus
};