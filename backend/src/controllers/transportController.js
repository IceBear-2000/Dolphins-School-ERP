const { query } = require('../config/database');

/** GET /api/fee/transport/slabs?session= */
const getTransportSlabs = async (req, res) => {
  try {
    const { session } = req.query;
    const { school_id } = req.user;

    if (!session) return res.status(400).json({ success: false, message: 'session is required' });

    const result = await query(
      `SELECT ts.*,
         COUNT(st.id) FILTER (WHERE st.is_active = true) AS student_count
       FROM transport_slabs ts
       LEFT JOIN student_transport st ON st.slab_id = ts.id
       WHERE ts.school_id = $1 AND ts.session = $2
       GROUP BY ts.id
       ORDER BY ts.km_from ASC`,
      [school_id, session]
    );
    res.json({ success: true, slabs: result.rows });
  } catch (error) {
    console.error('getTransportSlabs error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/** POST /api/fee/transport/slabs */
const createTransportSlab = async (req, res) => {
  try {
    let { session, label, km_from, km_to, monthly_amount } = req.body;
    const { school_id, id: user_id } = req.user;

    if (!session || km_from === undefined || km_from === null || !monthly_amount) {
      return res.status(400).json({ success: false, message: 'session, km_from, and monthly_amount are required' });
    }

    km_from = parseFloat(km_from);
    km_to   = km_to !== '' && km_to != null ? parseFloat(km_to) : null;
    monthly_amount = parseFloat(monthly_amount);

    if (km_from < 0) return res.status(400).json({ success: false, message: 'km_from must be >= 0' });
    if (monthly_amount <= 0) return res.status(400).json({ success: false, message: 'monthly_amount must be > 0' });
    if (km_to !== null && km_to <= km_from) return res.status(400).json({ success: false, message: 'km_to must be greater than km_from' });

    if (!label || !label.trim()) {
      label = km_to !== null ? `${km_from}-${km_to} km` : `${km_from}+ km`;
    }

    // Overlap check
    const overlap = await query(
      `SELECT id FROM transport_slabs
       WHERE school_id = $1 AND session = $2
         AND (
           (km_from < $4 AND (km_to IS NULL OR km_to > $3))
           OR ($3 < COALESCE($4, 99999) AND (km_to IS NULL OR km_to > $3) AND km_from < COALESCE($4, 99999))
         )`,
      [school_id, session, km_from, km_to]
    );
    if (overlap.rows.length > 0) {
      return res.status(400).json({ success: false, message: 'This km range overlaps with an existing slab' });
    }

    const result = await query(
      `INSERT INTO transport_slabs (school_id, session, label, km_from, km_to, monthly_amount)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [school_id, session, label, km_from, km_to, monthly_amount]
    );
    const slab = result.rows[0];

    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1, 'CREATE_TRANSPORT_SLAB', 'fee', $2, $3)`,
      [user_id, JSON.stringify(slab), school_id]
    );

    res.status(201).json({ success: true, slab });
  } catch (error) {
    console.error('createTransportSlab error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/** PUT /api/fee/transport/slabs/:id */
const updateTransportSlab = async (req, res) => {
  try {
    const { id } = req.params;
    let { label, km_from, km_to, monthly_amount, is_active } = req.body;
    const { school_id, id: user_id } = req.user;

    const existing = await query(
      `SELECT ts.*, COUNT(st.id) FILTER (WHERE st.is_active = true) AS student_count
       FROM transport_slabs ts
       LEFT JOIN student_transport st ON st.slab_id = ts.id
       WHERE ts.id = $1 AND ts.school_id = $2
       GROUP BY ts.id`,
      [id, school_id]
    );
    if (existing.rows.length === 0) return res.status(404).json({ success: false, message: 'Slab not found' });

    const current = existing.rows[0];
    const hasStudents = parseInt(current.student_count) > 0;

    let newLabel  = current.label;
    let newKmFrom = parseFloat(current.km_from);
    let newKmTo   = current.km_to != null ? parseFloat(current.km_to) : null;
    let newAmount = parseFloat(current.monthly_amount);
    let newActive = is_active !== undefined ? is_active : current.is_active;

    if (!hasStudents) {
      if (label !== undefined) newLabel = label;
      if (km_from !== undefined) newKmFrom = parseFloat(km_from);
      if (km_to !== undefined) newKmTo = km_to !== '' && km_to != null ? parseFloat(km_to) : null;
      if (monthly_amount !== undefined) newAmount = parseFloat(monthly_amount);
    }

    const result = await query(
      `UPDATE transport_slabs
       SET label = $1, km_from = $2, km_to = $3, monthly_amount = $4, is_active = $5, updated_at = NOW()
       WHERE id = $6 AND school_id = $7
       RETURNING *`,
      [newLabel, newKmFrom, newKmTo, newAmount, newActive, id, school_id]
    );

    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, new_data, school_id)
       VALUES ($1, 'UPDATE_TRANSPORT_SLAB', 'fee', $2, $3, $4)`,
      [user_id, JSON.stringify(current), JSON.stringify(result.rows[0]), school_id]
    );

    res.json({ success: true, slab: result.rows[0] });
  } catch (error) {
    console.error('updateTransportSlab error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/** DELETE /api/fee/transport/slabs/:id */
const deleteTransportSlab = async (req, res) => {
  try {
    const { id } = req.params;
    const { school_id, id: user_id } = req.user;

    const existing = await query(
      `SELECT ts.*, COUNT(st.id) FILTER (WHERE st.is_active = true) AS student_count
       FROM transport_slabs ts
       LEFT JOIN student_transport st ON st.slab_id = ts.id
       WHERE ts.id = $1 AND ts.school_id = $2
       GROUP BY ts.id`,
      [id, school_id]
    );
    if (existing.rows.length === 0) return res.status(404).json({ success: false, message: 'Slab not found' });

    const slab = existing.rows[0];
    if (parseInt(slab.student_count) > 0) {
      return res.status(400).json({ success: false, message: `Cannot delete — ${slab.student_count} student(s) assigned to this slab` });
    }

    await query(`DELETE FROM transport_slabs WHERE id = $1 AND school_id = $2`, [id, school_id]);

    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, school_id)
       VALUES ($1, 'DELETE_TRANSPORT_SLAB', 'fee', $2, $3)`,
      [user_id, JSON.stringify(slab), school_id]
    );

    res.json({ success: true, message: 'Slab deleted' });
  } catch (error) {
    console.error('deleteTransportSlab error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/** GET /api/fee/transport/students?session=&slab_id=&search= */
const getTransportStudents = async (req, res) => {
  try {
    const { session, slab_id, search } = req.query;
    const { school_id } = req.user;

    if (!session) return res.status(400).json({ success: false, message: 'session is required' });

    let whereClause = `st.school_id = $1 AND st.session = $2 AND st.is_active = true`;
    const params = [school_id, session];

    if (slab_id) {
      params.push(slab_id);
      whereClause += ` AND st.slab_id = $${params.length}`;
    }

    if (search) {
      params.push(`%${search}%`);
      whereClause += ` AND (s.full_name ILIKE $${params.length} OR s.enrollment_no ILIKE $${params.length})`;
    }

    const result = await query(
      `SELECT
         st.id, st.student_id, st.slab_id, st.pickup_point, st.vehicle_no, st.assigned_at,
         s.full_name, s.enrollment_no, s.photo_url,
         c.name AS class_name, sec.name AS section_name,
         ts.label AS slab_label, ts.monthly_amount, ts.km_from, ts.km_to
       FROM student_transport st
       JOIN students s ON s.id = st.student_id
       LEFT JOIN classes c ON c.id = s.class_id
       LEFT JOIN sections sec ON sec.id = s.section_id
       JOIN transport_slabs ts ON ts.id = st.slab_id
       WHERE ${whereClause}
       ORDER BY s.full_name ASC`,
      params
    );
    res.json({ success: true, students: result.rows });
  } catch (error) {
    console.error('getTransportStudents error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/** POST /api/fee/transport/assign */
const assignStudentTransport = async (req, res) => {
  try {
    const { student_id, slab_id, session, pickup_point, vehicle_no } = req.body;
    const { school_id, id: user_id } = req.user;

    if (!student_id || !slab_id || !session) {
      return res.status(400).json({ success: false, message: 'student_id, slab_id, and session are required' });
    }

    const studentCheck = await query(`SELECT id FROM students WHERE id = $1 AND school_id = $2`, [student_id, school_id]);
    if (studentCheck.rows.length === 0) return res.status(404).json({ success: false, message: 'Student not found' });

    const slabCheck = await query(`SELECT id, label FROM transport_slabs WHERE id = $1 AND school_id = $2 AND is_active = true`, [slab_id, school_id]);
    if (slabCheck.rows.length === 0) return res.status(404).json({ success: false, message: 'Slab not found or inactive' });

    const result = await query(
      `INSERT INTO student_transport (school_id, student_id, slab_id, session, pickup_point, vehicle_no, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, true)
       ON CONFLICT (student_id, session)
       DO UPDATE SET slab_id = EXCLUDED.slab_id, pickup_point = EXCLUDED.pickup_point,
                     vehicle_no = EXCLUDED.vehicle_no, is_active = true, assigned_at = NOW()
       RETURNING *`,
      [school_id, student_id, slab_id, session, pickup_point || null, vehicle_no || null]
    );

    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1, 'ASSIGN_TRANSPORT', 'fee', $2, $3)`,
      [user_id, JSON.stringify({ student_id, slab_label: slabCheck.rows[0].label, session }), school_id]
    );

    res.json({ success: true, record: result.rows[0] });
  } catch (error) {
    console.error('assignStudentTransport error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/** DELETE /api/fee/transport/students/:student_id?session= */
const removeStudentTransport = async (req, res) => {
  try {
    const { student_id } = req.params;
    const { session } = req.query;
    const { school_id, id: user_id } = req.user;

    if (!session) return res.status(400).json({ success: false, message: 'session is required' });

    const result = await query(
      `UPDATE student_transport SET is_active = false
       WHERE student_id = $1 AND session = $2 AND school_id = $3
       RETURNING *`,
      [student_id, session, school_id]
    );
    if (result.rowCount === 0) return res.status(404).json({ success: false, message: 'Transport record not found' });

    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, school_id)
       VALUES ($1, 'REMOVE_TRANSPORT', 'fee', $2, $3)`,
      [user_id, JSON.stringify({ student_id, session }), school_id]
    );

    res.json({ success: true, message: 'Student removed from transport' });
  } catch (error) {
    console.error('removeStudentTransport error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = {
  getTransportSlabs,
  createTransportSlab,
  updateTransportSlab,
  deleteTransportSlab,
  getTransportStudents,
  assignStudentTransport,
  removeStudentTransport,
};
