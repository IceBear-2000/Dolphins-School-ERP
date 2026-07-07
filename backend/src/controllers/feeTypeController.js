const { query } = require('../config/database');

/**
 * getFeeTypes — GET all fee types for school, include structure_count
 */
const getFeeTypes = async (req, res) => {
  try {
    const { school_id } = req.user;
    const result = await query(
      `SELECT ft.*, 
        (SELECT COUNT(*) FROM fee_structures fs WHERE fs.fee_type_id = ft.id AND fs.school_id = ft.school_id) as structure_count
       FROM fee_types ft
       WHERE ft.school_id = $1
       ORDER BY
         CASE ft.code
           WHEN 'TUITION'      THEN 1
           WHEN 'TRANSPORT'    THEN 2
           WHEN 'SPORTS'       THEN 3
           WHEN 'ADMISSION'    THEN 4
           WHEN 'REGISTRATION' THEN 5
           WHEN 'MISC'         THEN 6
           ELSE 7
         END, ft.created_at ASC`,
      [school_id]
    );
    res.json({ success: true, feeTypes: result.rows });
  } catch (error) {
    console.error('getFeeTypes error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/**
 * createFeeType — POST, only for MISC category (non-system)
 */
const createFeeType = async (req, res) => {
  try {
    const { name, frequency } = req.body;
    const { school_id, id: user_id } = req.user;

    if (!name || !frequency) {
      return res.status(400).json({ success: false, message: 'Name and frequency are required' });
    }

    if (!['monthly', 'quarterly', 'one_time', 'on_demand'].includes(frequency)) {
      return res.status(400).json({ success: false, message: 'Invalid frequency value' });
    }

    const code = `MISC_${name.toUpperCase().replace(/\s+/g, '_')}_${Date.now()}`;
    const category = 'misc';
    const is_system = false;

    const result = await query(
      `INSERT INTO fee_types (school_id, name, code, category, frequency, is_system)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [school_id, name, code, category, frequency, is_system]
    );

    const newFeeType = result.rows[0];

    // Log to activity_logs
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [user_id, 'CREATE', 'fee', JSON.stringify(newFeeType), school_id]
    );

    res.json({ success: true, feeType: newFeeType });
  } catch (error) {
    console.error('createFeeType error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/**
 * updateFeeType — PUT /:id
 */
const updateFeeType = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, frequency, is_active } = req.body;
    const { school_id, id: user_id } = req.user;

    // Get current fee type
    const currentResult = await query(
      `SELECT * FROM fee_types WHERE id = $1 AND school_id = $2`,
      [id, school_id]
    );

    if (currentResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Fee type not found' });
    }

    const ft = currentResult.rows[0];

    if (frequency && !['monthly', 'quarterly', 'one_time', 'on_demand'].includes(frequency)) {
      return res.status(400).json({ success: false, message: 'Invalid frequency value' });
    }

    const newName = ft.is_system ? ft.name : (name || ft.name);
    const canChangeFreq = !ft.is_system || ['TUITION', 'TRANSPORT', 'SPORTS'].includes(ft.code); // ADMISSION, REGISTRATION, MISC locked at one_time
    const newFreq = canChangeFreq ? (frequency || ft.frequency) : ft.frequency;
    const newActive = is_active !== undefined ? is_active : ft.is_active;

    const result = await query(
      `UPDATE fee_types
       SET name = $1, frequency = $2, is_active = $3, updated_at = NOW()
       WHERE id = $4 AND school_id = $5
       RETURNING *`,
      [newName, newFreq, newActive, id, school_id]
    );

    const updated = result.rows[0];

    // Log to activity_logs
    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, new_data, school_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [user_id, 'UPDATE', 'fee', JSON.stringify(ft), JSON.stringify(updated), school_id]
    );

    res.json({ success: true, feeType: updated });
  } catch (error) {
    console.error('updateFeeType error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/**
 * deleteFeeType — DELETE /:id
 */
const deleteFeeType = async (req, res) => {
  try {
    const { id } = req.params;
    const { school_id, id: user_id } = req.user;

    // Get current fee type
    const currentResult = await query(
      `SELECT * FROM fee_types WHERE id = $1 AND school_id = $2`,
      [id, school_id]
    );

    if (currentResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Fee type not found' });
    }

    const current = currentResult.rows[0];

    if (current.is_system) {
      return res.status(400).json({ success: false, message: 'System fee types cannot be deleted' });
    }

    // Check if used in fee_collections
    const usedResult = await query(
      `SELECT COUNT(*) FROM fee_collections WHERE fee_type_id = $1 AND school_id = $2`,
      [id, school_id]
    );

    if (parseInt(usedResult.rows[0].count) > 0) {
      return res.status(400).json({ success: false, message: 'Cannot delete fee type already used in collections' });
    }

    // Delete from fee_structures first
    await query(`DELETE FROM fee_structures WHERE fee_type_id = $1 AND school_id = $2`, [id, school_id]);

    // Delete from fee_types
    await query(`DELETE FROM fee_types WHERE id = $1 AND school_id = $2`, [id, school_id]);

    // Log to activity_logs
    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, school_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [user_id, 'DELETE', 'fee', JSON.stringify(current), school_id]
    );

    res.json({ success: true, message: 'Fee type deleted successfully' });
  } catch (error) {
    console.error('deleteFeeType error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/**
 * initDefaultFeeTypes — helper function
 */
const initDefaultFeeTypes = async (school_id) => {
  const defaults = [
    {name:'Tuition Fee',      code:'TUITION',       frequency:'monthly',   is_system:true},
    {name:'Transport Fee',    code:'TRANSPORT',     frequency:'monthly',   is_system:true},
    {name:'Sports Fee',       code:'SPORTS',        frequency:'monthly',   is_system:true},
    {name:'Admission Fee',    code:'ADMISSION',     frequency:'one_time',  is_system:true},
    {name:'Registration Fee', code:'REGISTRATION',  frequency:'one_time',  is_system:true},
    {name:'MISC Fee',         code:'MISC',          frequency:'one_time',  is_system:false}
  ];

  for (const item of defaults) {
    await query(
      `INSERT INTO fee_types (school_id, name, code, category, frequency, is_system)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT DO NOTHING`,
      [school_id, item.name, item.code, 'fixed', item.frequency, item.is_system]
    );
  }
};

module.exports = {
  getFeeTypes,
  createFeeType,
  updateFeeType,
  deleteFeeType,
  initDefaultFeeTypes
};
