const { query } = require('../config/database');

// Mark attendance for entire class
const markAttendance = async (req, res) => {
  try {
    const { class_id, section_id, date, attendance_data, school_id } = req.body;
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const assignedSchoolId = isSuperAdmin ? school_id : req.user.school_id;

    if (!class_id || !date || !attendance_data || attendance_data.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Class, date and attendance data are required'
      });
    }

    // attendance_data = [{ student_id, status, remarks }]
    let marked = 0;
    for (const record of attendance_data) {
      await query(
        `INSERT INTO attendance (school_id, class_id, section_id, student_id, date, status, remarks, marked_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (student_id, date)
         DO UPDATE SET status = $6, remarks = $7, marked_by = $8`,
        [assignedSchoolId, class_id, section_id || null,
         record.student_id, date, record.status || 'present',
         record.remarks || null, req.user.id]
      );
      marked++;
    }

    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'MARK_ATTENDANCE', 'attendance',
       JSON.stringify({ class_id, date, total: marked }), assignedSchoolId]
    );

    res.json({
      success: true,
      message: `Attendance marked for ${marked} students!`,
      marked
    });
  } catch (error) {
    console.error('markAttendance error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Get attendance by class, section, date
const getAttendance = async (req, res) => {
  try {
    const { class_id, section_id, date, school_id } = req.query;
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const assignedSchoolId = isSuperAdmin ? school_id : req.user.school_id;

    if (!class_id || !date) {
      return res.status(400).json({
        success: false,
        message: 'Class and date are required'
      });
    }

    // Get all students of the class with their attendance for the day
    let studentQuery = `
      SELECT st.id, st.first_name, st.last_name, st.enrollment_no, st.photo,
             st.roll_no,
             a.status as attendance_status, a.remarks as attendance_remarks,
             a.id as attendance_id
      FROM students st
      LEFT JOIN attendance a ON a.student_id = st.id AND a.date = $3
      WHERE st.class_id = $1 AND st.school_id = $2 AND st.status = 'active'
    `;

    const params = [class_id, assignedSchoolId, date];

    if (section_id) {
      studentQuery += ` AND st.section_id = $4`;
      params.push(section_id);
    }

    studentQuery += ` ORDER BY st.first_name ASC`;

    const result = await query(studentQuery, params);

    // Summary
    const total    = result.rows.length;
    const present  = result.rows.filter(s => s.attendance_status === 'present').length;
    const absent   = result.rows.filter(s => s.attendance_status === 'absent').length;
    const late     = result.rows.filter(s => s.attendance_status === 'late').length;
    const leave    = result.rows.filter(s => s.attendance_status === 'leave').length;
    const unmarked = result.rows.filter(s => !s.attendance_status).length;

    res.json({
      success: true,
      students: result.rows,
      summary: { total, present, absent, late, leave, unmarked }
    });
  } catch (error) {
    console.error('getAttendance error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Get student attendance history
const getStudentAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const { from_date, to_date, month, year } = req.query;

    const conditions = ['a.student_id = $1'];
    const params     = [id];
    let   idx        = 2;

    if (from_date && to_date) {
      params.push(from_date, to_date);
      conditions.push(`a.date BETWEEN $${idx++} AND $${idx++}`);
    } else if (month && year) {
      params.push(year, month);
      conditions.push(`EXTRACT(YEAR FROM a.date) = $${idx++}`);
      conditions.push(`EXTRACT(MONTH FROM a.date) = $${idx++}`);
    }

    const result = await query(
      `SELECT a.*, u.name as marked_by_name
       FROM attendance a
       LEFT JOIN users u ON a.marked_by = u.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY a.date DESC`,
      params
    );

    const total      = result.rows.length;
    const present    = result.rows.filter(r => r.status === 'present').length;
    const absent     = result.rows.filter(r => r.status === 'absent').length;
    const late       = result.rows.filter(r => r.status === 'late').length;
    const leave      = result.rows.filter(r => r.status === 'leave').length;
    const percentage = total > 0 ? ((present + late) / total * 100).toFixed(1) : 0;

    res.json({
      success: true,
      attendance: result.rows,
      summary: { total, present, absent, late, leave, percentage }
    });
  } catch (error) {
    console.error('getStudentAttendance error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Get monthly attendance summary for a class
const getAttendanceSummary = async (req, res) => {
  try {
    const { class_id, section_id, month, year, school_id } = req.query;
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const assignedSchoolId = isSuperAdmin ? school_id : req.user.school_id;

    const conditions = ['st.class_id = $1', 'st.school_id = $2', 'st.status = \'active\''];
    const params     = [class_id, assignedSchoolId, month, year];

    if (section_id) conditions.push(`st.section_id = $5`);

    const result = await query(
      `SELECT
         st.id, st.first_name, st.last_name, st.enrollment_no, st.roll_no,
         COUNT(a.id)                                                    AS total_days,
         COUNT(CASE WHEN a.status = 'present' THEN 1 END)              AS present_days,
         COUNT(CASE WHEN a.status = 'absent'  THEN 1 END)              AS absent_days,
         COUNT(CASE WHEN a.status = 'late'    THEN 1 END)              AS late_days,
         COUNT(CASE WHEN a.status = 'leave'   THEN 1 END)              AS leave_days,
         ROUND(
           COUNT(CASE WHEN a.status IN ('present','late') THEN 1 END)::numeric /
           NULLIF(COUNT(a.id), 0) * 100, 1
         ) AS percentage
       FROM students st
       LEFT JOIN attendance a ON a.student_id = st.id
         AND EXTRACT(MONTH FROM a.date) = $3
         AND EXTRACT(YEAR  FROM a.date) = $4
       WHERE ${conditions.join(' AND ')}
       GROUP BY st.id, st.first_name, st.last_name, st.enrollment_no, st.roll_no
       ORDER BY st.first_name ASC`,
      section_id ? [...params, section_id] : params
    );

    res.json({ success: true, summary: result.rows });
  } catch (error) {
    console.error('getAttendanceSummary error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// Update single student attendance
const updateAttendance = async (req, res) => {
  try {
    const { id }              = req.params;
    const { status, remarks } = req.body;

    const result = await query(
      `UPDATE attendance SET status = $1, remarks = $2 WHERE id = $3 RETURNING *`,
      [status, remarks, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Attendance record not found' });
    }

    res.json({ success: true, message: 'Attendance updated!', attendance: result.rows[0] });
  } catch (error) {
    console.error('updateAttendance error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// ─── Leave management ─────────────────────────────────────────────────────────

const applyLeave = async (req, res) => {
  try {
    const { student_id, from_date, to_date, reason, school_id } = req.body;
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const assignedSchoolId = isSuperAdmin ? school_id : req.user.school_id;

    const result = await query(
      `INSERT INTO leaves (school_id, student_id, from_date, to_date, reason)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [assignedSchoolId, student_id, from_date, to_date, reason]
    );

    res.status(201).json({
      success: true,
      message: 'Leave applied successfully!',
      leave: result.rows[0]
    });
  } catch (error) {
    console.error('applyLeave error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const approveLeave = async (req, res) => {
  try {
    const { id }     = req.params;
    const { status } = req.body;

    const result = await query(
      `UPDATE leaves SET status = $1, approved_by = $2 WHERE id = $3 RETURNING *`,
      [status, req.user.id, id]
    );

    res.json({ success: true, message: `Leave ${status}!`, leave: result.rows[0] });
  } catch (error) {
    console.error('approveLeave error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const getLeaves = async (req, res) => {
  try {
    const { student_id, status, school_id } = req.query;
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const assignedSchoolId = isSuperAdmin ? school_id : req.user.school_id;

    const conditions = ['l.school_id = $1'];
    const params     = [assignedSchoolId];
    let   idx        = 2;

    if (student_id) { conditions.push(`l.student_id = $${idx++}`); params.push(student_id); }
    if (status)     { conditions.push(`l.status = $${idx++}`);     params.push(status); }

    const result = await query(
      `SELECT l.*,
         st.first_name, st.last_name, st.enrollment_no,
         u.name AS approved_by_name
       FROM leaves l
       JOIN students  st ON l.student_id  = st.id
       LEFT JOIN users u  ON l.approved_by = u.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY l.created_at DESC`,
      params
    );

    res.json({ success: true, leaves: result.rows });
  } catch (error) {
    console.error('getLeaves error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = {
  markAttendance, getAttendance, getStudentAttendance,
  getAttendanceSummary, updateAttendance,
  applyLeave, approveLeave, getLeaves,
};
