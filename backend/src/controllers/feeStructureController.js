const { query } = require('../config/database');

/**
 * getFeeStructures
 * GET /api/fee/structures?session=2025-26
 */
const getFeeStructures = async (req, res) => {
  try {
    const { session } = req.query;
    const { school_id } = req.user;

    if (!session) {
      return res.status(400).json({ success: false, message: 'session is required' });
    }

    // 1. Fetch all classes for this school
    const classesResult = await query(
      `SELECT id as class_id, name as class_name 
       FROM classes 
       WHERE school_id = $1 AND is_active = true 
       ORDER BY display_order ASC, id ASC`,
      [school_id]
    );
    const classes = classesResult.rows;

    // 2. Fetch all fee types (excluding TRANSPORT and SPORTS)
    const feeTypesResult = await query(
      `SELECT id as fee_type_id, name as fee_type_name, code as fee_type_code, frequency 
       FROM fee_types 
       WHERE school_id = $1 AND is_active = true 
       AND code NOT IN ('TRANSPORT', 'SPORTS')
       ORDER BY
         CASE code
           WHEN 'TUITION'      THEN 1
           WHEN 'ADMISSION'    THEN 2
           WHEN 'REGISTRATION' THEN 3
           WHEN 'MISC'         THEN 4
           ELSE 5
         END, created_at ASC`,
      [school_id]
    );
    const feeTypes = feeTypesResult.rows;

    // 3. Fetch all existing fee structures for this session
    const structuresResult = await query(
      `SELECT fs.id as structure_id, fs.class_id, fs.fee_type_id, fs.amount, fs.frequency
       FROM fee_structures fs
       WHERE fs.school_id = $1 AND fs.session = $2`,
      [school_id, session]
    );
    const structures = structuresResult.rows;

    // 4. Group data by class
    const data = classes.map(cls => {
      const classFees = feeTypes.map(ft => {
        const existing = structures.find(s => s.class_id === cls.class_id && s.fee_type_id === ft.fee_type_id);
        return {
          fee_type_id: ft.fee_type_id,
          fee_type_name: ft.fee_type_name,
          fee_type_code: ft.fee_type_code,
          frequency: existing ? existing.frequency : ft.frequency,
          amount: existing ? parseFloat(existing.amount) : 0,
          structure_id: existing ? existing.structure_id : null
        };
      });

      return {
        class_id: cls.class_id,
        class_name: cls.class_name,
        fees: classFees
      };
    });

    res.json({ success: true, data, feeTypes });
  } catch (error) {
    console.error('getFeeStructures error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/**
 * upsertFeeStructure
 * POST /api/fee/structures/upsert
 */
const upsertFeeStructure = async (req, res) => {
  try {
    const { class_id, fee_type_id, session, amount, frequency } = req.body;
    const { school_id, id: user_id } = req.user;

    const result = await query(
      `INSERT INTO fee_structures (school_id, fee_type_id, class_id, session, amount, frequency, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, true)
       ON CONFLICT (school_id, fee_type_id, class_id, session)
       DO UPDATE SET amount = EXCLUDED.amount, frequency = EXCLUDED.frequency, updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [school_id, fee_type_id, class_id, session, parseFloat(amount), frequency]
    );

    const updated = result.rows[0];

    // Log to activity_logs
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [user_id, 'UPSERT_FEE_STRUCTURE', 'fee', JSON.stringify(updated), school_id]
    );

    res.json({ success: true, structure: updated });
  } catch (error) {
    console.error('upsertFeeStructure error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/**
 * bulkUpsertFeeStructures
 * POST /api/fee/structures/bulk
 */
const bulkUpsertFeeStructures = async (req, res) => {
  try {
    const { session, structures } = req.body;
    const { school_id, id: user_id } = req.user;

    if (!session || !Array.isArray(structures)) {
      return res.status(400).json({ success: false, message: 'session and structures array are required' });
    }

    for (const item of structures) {
      await query(
        `INSERT INTO fee_structures (school_id, fee_type_id, class_id, session, amount, frequency, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, true)
         ON CONFLICT (school_id, fee_type_id, class_id, session)
         DO UPDATE SET amount = EXCLUDED.amount, frequency = EXCLUDED.frequency, updated_at = CURRENT_TIMESTAMP`,
        [school_id, item.fee_type_id, item.class_id, session, parseFloat(item.amount), item.frequency]
      );
    }

    // Log to activity_logs
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [user_id, 'BULK_UPSERT_FEE_STRUCTURES', 'fee', JSON.stringify({ session, count: structures.length }), school_id]
    );

    res.json({ success: true, message: 'Bulk updated fee structures for session ' + session });
  } catch (error) {
    console.error('bulkUpsertFeeStructures error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/**
 * copyFromLastSession
 * POST /api/fee/structures/copy-session
 */
const copyFromLastSession = async (req, res) => {
  try {
    const { from_session, to_session } = req.body;
    const { school_id, id: user_id } = req.user;

    if (!from_session || !to_session) {
      return res.status(400).json({ success: false, message: 'from_session and to_session are required' });
    }

    // Insert records for to_session by copying from from_session
    // Skip if already exists in to_session
    const result = await query(
      `INSERT INTO fee_structures (school_id, fee_type_id, class_id, session, amount, frequency, is_active)
       SELECT school_id, fee_type_id, class_id, $2, amount, frequency, is_active
       FROM fee_structures
       WHERE school_id = $1 AND session = $3
       ON CONFLICT (school_id, fee_type_id, class_id, session) DO NOTHING`,
      [school_id, to_session, from_session]
    );

    const copiedCount = result.rowCount;

    // Log to activity_logs
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [user_id, 'COPY_FEE_STRUCTURE_SESSION', 'fee', JSON.stringify({ from_session, to_session, copiedCount }), school_id]
    );

    res.json({ success: true, copiedCount });
  } catch (error) {
    console.error('copyFromLastSession error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = {
  getFeeStructures,
  upsertFeeStructure,
  bulkUpsertFeeStructures,
  copyFromLastSession
};
