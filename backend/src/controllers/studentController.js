const { query } = require('../config/database');

const generateEnrollmentNo = async (schoolId, academicYear) => {
  const school = await query(
    'SELECT enrollment_prefix, enrollment_start, enrollment_year_format FROM schools WHERE id = $1',
    [schoolId]
  );
  const s = school.rows[0] || {};
  const prefix  = s.enrollment_prefix || 'STU';
  const start   = parseInt(s.enrollment_start || '1', 10);
  const yearFmt = s.enrollment_year_format || 'YYYY-YY';

  let yearPart = '';
  if (academicYear && yearFmt === 'YYYY-YY') {
    yearPart = academicYear.substring(0, 7);
  } else if (academicYear) {
    yearPart = academicYear.substring(0, 4);
  }

  const last = await query(
    `SELECT enrollment_no FROM students
     WHERE school_id = $1 AND academic_year = $2
     ORDER BY id DESC LIMIT 1`,
    [schoolId, academicYear]
  );

  let nextNum = start;
  if (last.rows.length > 0) {
    const match = (last.rows[0].enrollment_no || '').match(/(\d+)$/);
    if (match) nextNum = parseInt(match[1], 10) + 1;
  }

  const padded = String(nextNum).padStart(4, '0');
  return yearPart ? `${prefix}${yearPart}${padded}` : `${prefix}${padded}`;
};

const getAllStudents = async (req, res) => {
  try {
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const isTeacher    = req.user.role_name === 'Teacher';
    const school_id    = isSuperAdmin ? req.query.school_id : req.user.school_id;

    const { class_id, section_id, status, search, academic_year, page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const params = [];

    let q = `
      SELECT st.*,
             c.name   AS class_name,
             sec.name AS section_name,
             s.name   AS school_name
      FROM students st
      LEFT JOIN classes  c   ON st.class_id   = c.id
      LEFT JOIN sections sec ON st.section_id = sec.id
      LEFT JOIN schools  s   ON st.school_id  = s.id
      WHERE 1=1`;

    if (school_id) {
      params.push(school_id);
      q += ` AND st.school_id = $${params.length}`;
    }
    if (class_id) {
      params.push(class_id);
      q += ` AND st.class_id = $${params.length}`;
    }
    if (section_id) {
      params.push(section_id);
      q += ` AND st.section_id = $${params.length}`;
    }
    if (status) {
      params.push(status);
      q += ` AND st.status = $${params.length}`;
    }
    if (academic_year) {
      params.push(academic_year);
      q += ` AND st.academic_year = $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      q += ` AND (st.first_name     ILIKE $${params.length}
                OR st.last_name      ILIKE $${params.length}
                OR st.enrollment_no  ILIKE $${params.length}
                OR st.sr_no          ILIKE $${params.length}
                OR st.father_name    ILIKE $${params.length}
                OR st.mobile         ILIKE $${params.length}
                OR st.school_email   ILIKE $${params.length}
                OR st.personal_email ILIKE $${params.length})`;
    }
    if (isTeacher) {
      params.push(req.user.id);
      q += ` AND sec.class_teacher_id = $${params.length}`;
    }

    const countRes = await query(`SELECT COUNT(*) FROM (${q}) AS sub`, params);
    const total = parseInt(countRes.rows[0].count, 10);

    q += ` ORDER BY c.display_order ASC, sec.name ASC, st.first_name ASC`;
    params.push(parseInt(limit));
    q += ` LIMIT $${params.length}`;
    params.push(offset);
    q += ` OFFSET $${params.length}`;

    const result = await query(q, params);
    res.json({
      success: true,
      students: result.rows,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('getAllStudents error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const getStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query(
      `SELECT st.*,
              c.name   AS class_name,
              sec.name AS section_name,
              s.name   AS school_name
       FROM students st
       LEFT JOIN classes  c   ON st.class_id   = c.id
       LEFT JOIN sections sec ON st.section_id = sec.id
       LEFT JOIN schools  s   ON st.school_id  = s.id
       WHERE st.id = $1`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    const docs = await query(
      'SELECT * FROM student_documents WHERE student_id = $1 ORDER BY uploaded_at DESC',
      [id]
    );

    res.json({ success: true, student: result.rows[0], documents: docs.rows });
  } catch (error) {
    console.error('getStudent error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const createStudent = async (req, res) => {
  try {
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const school_id = isSuperAdmin ? req.body.school_id : req.user.school_id;

    if (!school_id) {
      return res.status(400).json({ success: false, message: 'School is required' });
    }

    const {
      class_id, section_id, academic_year, sr_no,
      // Personal
      first_name, last_name, date_of_birth, place_of_birth, gender, blood_group,
      religion, category, nationality, belongs_to, mark_of_identification, is_handicapped,
      // Identity
      aadhar_no, student_aadhar_no, student_aadhar_front, student_aadhar_back,
      birth_certificate_no, birth_certificate, pan_no,
      // Contact
      mobile, school_email, personal_email, photo_url,
      // Father
      father_name, father_mobile, father_email, father_occupation,
      father_occupation_details, father_photo_url,
      father_aadhar_no, father_aadhar_front, father_aadhar_back,
      // Mother
      mother_name, mother_mobile, mother_email, mother_occupation,
      mother_occupation_details, mother_photo_url,
      mother_aadhar_no, mother_aadhar_front, mother_aadhar_back,
      // Guardian
      guardian_name, guardian_mobile, guardian_relation, guardian_address, guardian_photo,
      // Address
      address_line1, address_line2, city, state, pincode, country,
      // Previous school
      prev_school_name, prev_class, prev_board, prev_percentage, tc_no,
      // Admission
      admission_date, status, student_remarks,
      // Pre-registration
      is_pre_registered, pre_registration_no,
      // Documents
      last_tc, admission_form, affidavit
    } = req.body;

    if (!first_name || !class_id || !section_id || !academic_year) {
      return res.status(400).json({
        success: false,
        message: 'First name, class, section, and academic year are required'
      });
    }

    const enrollment_no = await generateEnrollmentNo(school_id, academic_year);

    const result = await query(
      `INSERT INTO students (
        school_id, class_id, section_id, enrollment_no, academic_year, sr_no,
        first_name, last_name, date_of_birth, place_of_birth, gender, blood_group,
        religion, category, nationality, belongs_to, mark_of_identification, is_handicapped,
        aadhar_no, student_aadhar_no, student_aadhar_front, student_aadhar_back,
        birth_certificate_no, birth_certificate, pan_no,
        mobile, school_email, personal_email, photo_url,
        father_name, father_mobile, father_email, father_occupation,
        father_occupation_details, father_photo_url,
        father_aadhar_no, father_aadhar_front, father_aadhar_back,
        mother_name, mother_mobile, mother_email, mother_occupation,
        mother_occupation_details, mother_photo_url,
        mother_aadhar_no, mother_aadhar_front, mother_aadhar_back,
        guardian_name, guardian_mobile, guardian_relation, guardian_address, guardian_photo,
        address_line1, address_line2, city, state, pincode, country,
        prev_school_name, prev_class, prev_board, prev_percentage, tc_no,
        admission_date, status, student_remarks,
        is_pre_registered, pre_registration_no,
        last_tc, admission_form, affidavit
      ) VALUES (
        $1,$2,$3,$4,$5,$6,
        $7,$8,$9,$10,$11,$12,
        $13,$14,$15,$16,$17,$18,
        $19,$20,$21,$22,
        $23,$24,$25,
        $26,$27,$28,$29,
        $30,$31,$32,$33,
        $34,$35,
        $36,$37,$38,
        $39,$40,$41,$42,
        $43,$44,
        $45,$46,$47,
        $48,$49,$50,$51,$52,
        $53,$54,$55,$56,$57,$58,
        $59,$60,$61,$62,$63,
        $64,$65,$66,
        $67,$68,
        $69,$70,$71
      ) RETURNING *`,
      [
        school_id, class_id, section_id, enrollment_no, academic_year, sr_no || null,
        first_name, last_name || null, date_of_birth || null, place_of_birth || null,
        gender || null, blood_group || null,
        religion || null, category || null, nationality || 'Indian',
        belongs_to || null, mark_of_identification || null, is_handicapped || false,
        aadhar_no || null, student_aadhar_no || null, student_aadhar_front || null, student_aadhar_back || null,
        birth_certificate_no || null, birth_certificate || null, pan_no || null,
        mobile || null, school_email || null, personal_email || null, photo_url || null,
        father_name || null, father_mobile || null, father_email || null, father_occupation || null,
        father_occupation_details || null, father_photo_url || null,
        father_aadhar_no || null, father_aadhar_front || null, father_aadhar_back || null,
        mother_name || null, mother_mobile || null, mother_email || null, mother_occupation || null,
        mother_occupation_details || null, mother_photo_url || null,
        mother_aadhar_no || null, mother_aadhar_front || null, mother_aadhar_back || null,
        guardian_name || null, guardian_mobile || null, guardian_relation || null,
        guardian_address || null, guardian_photo || null,
        address_line1 || null, address_line2 || null, city || null, state || null,
        pincode || null, country || 'India',
        prev_school_name || null, prev_class || null, prev_board || null,
        prev_percentage || null, tc_no || null,
        admission_date || new Date().toISOString().split('T')[0],
        status || 'active', student_remarks || null,
        is_pre_registered || false, pre_registration_no || null,
        last_tc || null, admission_form || null, affidavit || null
      ]
    );

    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'CREATE_STUDENT', 'students', JSON.stringify(result.rows[0]), school_id]
    );

    res.status(201).json({ success: true, message: 'Student created successfully!', student: result.rows[0] });
  } catch (error) {
    console.error('createStudent error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const updateStudent = async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await query('SELECT * FROM students WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    const fields = [
      'class_id', 'section_id', 'sr_no',
      'first_name', 'last_name', 'date_of_birth', 'place_of_birth', 'gender', 'blood_group',
      'religion', 'category', 'nationality', 'belongs_to', 'mark_of_identification', 'is_handicapped',
      'aadhar_no', 'student_aadhar_no', 'student_aadhar_front', 'student_aadhar_back',
      'birth_certificate_no', 'birth_certificate', 'pan_no',
      'mobile', 'school_email', 'personal_email', 'photo_url',
      'father_name', 'father_mobile', 'father_email', 'father_occupation',
      'father_occupation_details', 'father_photo_url',
      'father_aadhar_no', 'father_aadhar_front', 'father_aadhar_back',
      'mother_name', 'mother_mobile', 'mother_email', 'mother_occupation',
      'mother_occupation_details', 'mother_photo_url',
      'mother_aadhar_no', 'mother_aadhar_front', 'mother_aadhar_back',
      'guardian_name', 'guardian_mobile', 'guardian_relation', 'guardian_address', 'guardian_photo',
      'address_line1', 'address_line2', 'city', 'state', 'pincode', 'country',
      'prev_school_name', 'prev_class', 'prev_board', 'prev_percentage', 'tc_no',
      'admission_date', 'student_remarks',
      'is_pre_registered', 'pre_registration_no',
      'last_tc', 'admission_form', 'affidavit'
    ];

    const setClauses = [];
    const params = [];

    for (const field of fields) {
      if (req.body[field] !== undefined) {
        params.push(req.body[field]);
        setClauses.push(`${field} = $${params.length}`);
      }
    }

    if (setClauses.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update' });
    }

    params.push(id);
    const result = await query(
      `UPDATE students SET ${setClauses.join(', ')} WHERE id = $${params.length} RETURNING *`,
      params
    );

    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [req.user.id, 'UPDATE_STUDENT', 'students',
       JSON.stringify(existing.rows[0]),
       JSON.stringify(result.rows[0]),
       existing.rows[0].school_id]
    );

    res.json({ success: true, message: 'Student updated successfully!', student: result.rows[0] });
  } catch (error) {
    console.error('updateStudent error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const updateStudentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason } = req.body;

    const validStatuses = ['active', 'inactive', 'transferred', 'passed_out', 'dropped'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value' });
    }

    const existing = await query('SELECT * FROM students WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    const result = await query(
      'UPDATE students SET status = $1 WHERE id = $2 RETURNING *',
      [status, id]
    );

    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [req.user.id, 'UPDATE_STUDENT_STATUS', 'students',
       JSON.stringify({ status: existing.rows[0].status }),
       JSON.stringify({ status, reason }),
       existing.rows[0].school_id]
    );

    res.json({ success: true, message: 'Student status updated!', student: result.rows[0] });
  } catch (error) {
    console.error('updateStudentStatus error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = {
  getAllStudents, getStudent, createStudent, updateStudent, updateStudentStatus
};
