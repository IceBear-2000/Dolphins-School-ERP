const { query } = require('../config/database');

const getAllTCs = async (req, res) => {
  try {
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const assignedSchoolId = isSuperAdmin ? req.query.school_id : req.user.school_id;
    const { search, academic_year } = req.query;

    let conditions = ['1=1'];
    let params = [];

    if (assignedSchoolId) {
      params.push(assignedSchoolId);
      conditions.push(`tc.school_id = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(st.first_name ILIKE $${params.length} OR st.last_name ILIKE $${params.length} OR tc.tc_no ILIKE $${params.length})`);
    }

    if (academic_year) {
      params.push(academic_year);
      conditions.push(`tc.academic_year = $${params.length}`);
    }

    const result = await query(
      `SELECT tc.id, tc.student_id, tc.school_id, tc.tc_no, 
        TO_CHAR(tc.issue_date, 'YYYY-MM-DD') as issue_date,
        tc.reason, tc.last_class, tc.last_section, tc.academic_year,
        tc.fees_cleared, tc.conduct, tc.remarks, tc.issued_by,
        tc.created_at,
        st.first_name, st.last_name, st.enrollment_no, st.photo,
        st.father_name, st.father_mobile,
        u.name as issued_by_name,
        s.name as school_name
       FROM transfer_certificates tc
       JOIN students st ON tc.student_id = st.id
       LEFT JOIN users u ON tc.issued_by = u.id
       LEFT JOIN schools s ON tc.school_id = s.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY tc.created_at DESC`,
      params
    );

    res.json({ success: true, tcs: result.rows });
  } catch (error) {
    console.error('getAllTCs error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const issueTC = async (req, res) => {
  try {
    const {
      student_id, issue_date, reason, fees_cleared,
      conduct, remarks, academic_year
    } = req.body;

    if (!student_id || !issue_date) {
      return res.status(400).json({
        success: false,
        message: 'Student and issue date are required'
      });
    }

    // Get student details
    const studentResult = await query(
      `SELECT st.*, c.name as class_name, sec.name as section_name
       FROM students st
       LEFT JOIN classes c ON st.class_id = c.id
       LEFT JOIN sections sec ON st.section_id = sec.id
       WHERE st.id = $1`,
      [student_id]
    );

    if (studentResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    const student = studentResult.rows[0];

    // Generate TC number
    const lastTC = await query(
      `SELECT tc_no FROM transfer_certificates
       WHERE school_id = $1 ORDER BY id DESC LIMIT 1`,
      [student.school_id]
    );

    let tcNo = 'TC/001';
    if (lastTC.rows.length > 0) {
      const lastNo = lastTC.rows[0].tc_no;
      const numMatch = lastNo.match(/\d+$/);
      if (numMatch) {
        const nextNum = parseInt(numMatch[0]) + 1;
        tcNo = `TC/${nextNum.toString().padStart(3, '0')}`;
      }
    }

    const dateOnly = typeof issue_date === 'string' ? issue_date.split('T')[0] : issue_date;

    // Insert TC
    const result = await query(
      `INSERT INTO transfer_certificates
        (student_id, school_id, tc_no, issue_date, reason,
         last_class, last_section, academic_year, fees_cleared, conduct, remarks, issued_by)
       VALUES ($1,$2,$3,$4::date,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING *`,
      [
        student_id, student.school_id, tcNo, dateOnly, reason,
        student.class_name, student.section_name,
        academic_year || student.academic_year,
        fees_cleared || false, conduct || 'Good', remarks, req.user.id
      ]
    );

    // Update student status to transferred (TC issued)
    await query(
      `UPDATE students SET
        status = 'transferred',
        tc_issued_date = $1::date,
        tc_issued_no = $2,
        tc_reason = $3,
        tc_fees_cleared = $4,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $5`,
      [dateOnly, tcNo, reason, fees_cleared, student_id]
    );

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'ISSUE_TC', 'tc',
       JSON.stringify(result.rows[0]), student.school_id]
    );

    res.status(201).json({
      success: true,
      message: 'TC issued successfully!',
      tc: result.rows[0]
    });
  } catch (error) {
    console.error('issueTC error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const getTC = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query(
      `SELECT tc.id, tc.student_id, tc.school_id, tc.tc_no,
        TO_CHAR(tc.issue_date, 'YYYY-MM-DD') as issue_date,
        tc.reason, tc.last_class, tc.last_section, tc.academic_year,
        tc.fees_cleared, tc.conduct, tc.remarks, tc.issued_by,
        tc.created_at,
        st.first_name, st.last_name, st.enrollment_no, st.photo,
        TO_CHAR(st.dob, 'YYYY-MM-DD') as dob,
        st.gender, st.father_name, st.mother_name,
        st.father_mobile, st.category, st.religion, st.aadhar_no,
        u.name as issued_by_name,
        s.name as school_name, s.address as school_address,
        s.logo_url, s.logo_white_url, s.affiliation_board,
        s.affiliation_number, s.contact_number as school_contact
       FROM transfer_certificates tc
       JOIN students st ON tc.student_id = st.id
       LEFT JOIN users u ON tc.issued_by = u.id
       LEFT JOIN schools s ON tc.school_id = s.id
       WHERE tc.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'TC not found' });
    }

    res.json({ success: true, tc: result.rows[0] });
  } catch (error) {
    console.error('getTC error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = { getAllTCs, issueTC, getTC };
