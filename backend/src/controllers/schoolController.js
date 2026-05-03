const { query } = require('../config/database');
const { initDefaultFeeTypes } = require('./feeTypeController');

// Get all schools — Super Admin only
const getAllSchools = async (req, res) => {
  try {
    const result = await query(
      `SELECT id, name, address, city, state, contact_number,
              email, principal_name, affiliation_board, affiliation_number,
              subscription_amount, logo_url, logo_white_url, logo_black_url, academic_year,
              classes_offered, enrollment_prefix, enrollment_start,
              enrollment_year_format, address_points, school_type,
              establishment_year, website, fax, medium_of_instruction,
              is_active, created_at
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
    const isSuperAdmin = req.user.role_name === 'Super Admin';

    // Branch Admin can only view their own school
    if (!isSuperAdmin && req.user.school_id !== parseInt(id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const result = await query(
      `SELECT id, name, address, city, state, contact_number,
              email, principal_name, affiliation_board, affiliation_number,
              subscription_amount, logo_url, logo_white_url, logo_black_url, academic_year,
              classes_offered, enrollment_prefix, enrollment_start,
              enrollment_year_format, address_points, school_type,
              establishment_year, website, fax, medium_of_instruction,
              is_active, created_at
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
      email, principal_name, affiliation_board, affiliation_number,
      subscription_amount, academic_year, classes_offered,
      logo_white_url, logo_black_url, enrollment_prefix, enrollment_start,
      enrollment_year_format, address_points, school_type,
      establishment_year, website, fax, medium_of_instruction,
    } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'School name is required' });
    }

    const result = await query(
      `INSERT INTO schools
        (name, address, city, state, contact_number, email,
         principal_name, affiliation_board, affiliation_number,
         subscription_amount, academic_year, classes_offered,
         logo_white_url, logo_black_url, enrollment_prefix, enrollment_start,
         enrollment_year_format, address_points, school_type,
         establishment_year, website, fax, medium_of_instruction)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
       RETURNING *`,
      [
        name, address, city, state, contact_number, email,
        principal_name, affiliation_board, affiliation_number || null,
        subscription_amount || null, academic_year, classes_offered,
        logo_white_url || null, logo_black_url || null, enrollment_prefix || null,
        enrollment_start || null, enrollment_year_format || 'none',
        address_points || null, school_type || null,
        establishment_year || null, website || null,
        fax || null, medium_of_instruction || null,
      ]
    );

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [req.user.id, 'CREATE_SCHOOL', 'schools',
       JSON.stringify(result.rows[0]), result.rows[0].id]
    );

    // Initialize default fee types for the new school
    await initDefaultFeeTypes(result.rows[0].id);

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

// Update school — Super Admin + Branch Admin (own school)
const updateSchool = async (req, res) => {
  try {
    const { id } = req.params;
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    if (!isSuperAdmin && req.user.school_id !== parseInt(id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const {
      name, address, city, state, contact_number,
      email, principal_name, affiliation_board, affiliation_number,
      subscription_amount, academic_year, classes_offered,
      logo_url, logo_white_url, logo_black_url, enrollment_prefix, enrollment_start,
      enrollment_year_format, address_points, school_type,
      establishment_year, website, fax, medium_of_instruction,
    } = req.body;

    const oldResult = await query('SELECT * FROM schools WHERE id = $1', [id]);
    if (oldResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'School not found' });
    }

    const result = await query(
      `UPDATE schools SET
        name                  = COALESCE($1,  name),
        address               = COALESCE($2,  address),
        city                  = COALESCE($3,  city),
        state                 = COALESCE($4,  state),
        contact_number        = COALESCE($5,  contact_number),
        email                 = COALESCE($6,  email),
        principal_name        = COALESCE($7,  principal_name),
        affiliation_board     = COALESCE($8,  affiliation_board),
        affiliation_number    = COALESCE($9,  affiliation_number),
        subscription_amount   = $10,
        academic_year         = COALESCE($11, academic_year),
        classes_offered       = COALESCE($12, classes_offered),
        logo_url              = COALESCE($13, logo_url),
        logo_white_url        = COALESCE($14, logo_white_url),
        logo_black_url        = COALESCE($15, logo_black_url),
        enrollment_prefix     = COALESCE($16, enrollment_prefix),
        enrollment_start      = COALESCE($17, enrollment_start),
        enrollment_year_format = COALESCE($18, enrollment_year_format),
        address_points        = COALESCE($19, address_points),
        school_type           = COALESCE($20, school_type),
        establishment_year    = COALESCE($21, establishment_year),
        website               = COALESCE($22, website),
        fax                   = COALESCE($23, fax),
        medium_of_instruction = COALESCE($24, medium_of_instruction),
        updated_at            = CURRENT_TIMESTAMP
       WHERE id = $25
       RETURNING *`,
      [
        name, address, city, state, contact_number, email,
        principal_name, affiliation_board, affiliation_number || null,
        subscription_amount || null, academic_year, classes_offered,
        logo_url || null, logo_white_url || null, logo_black_url || null,
        enrollment_prefix || null, enrollment_start || null,
        enrollment_year_format || null, address_points || null,
        school_type || null, establishment_year || null,
        website || null, fax || null, medium_of_instruction || null,
        id,
      ]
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

    const schoolResult = await query('SELECT * FROM schools WHERE id = $1', [id]);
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
