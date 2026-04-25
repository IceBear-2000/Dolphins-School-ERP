const { query } = require('../config/database');

// Maps frontend request field names → actual DB column names
const FIELD_MAP = {
  sr_no:                    'sr_no',
  first_name:               'first_name',
  last_name:                'last_name',
  date_of_birth:            'dob',
  place_of_birth:           'place_of_birth',
  gender:                   'gender',
  photo_url:                'photo',
  blood_group:              'blood_group',
  religion:                 'religion',
  category:                 'category',
  belongs_to:               'belongs_to',
  mark_of_identification:   'mark_of_identification',
  is_handicapped:           'is_handicapped',
  aadhar_no:                'aadhar_no',
  student_aadhar_no:        'student_aadhar_no',
  student_aadhar_front:     'student_aadhar_front',
  student_aadhar_back:      'student_aadhar_back',
  birth_certificate_no:     'birth_certificate_no',
  birth_certificate:        'birth_certificate',
  pan_no:                   'pan_no',
  mobile:                   'mobile',
  email:                    'email',
  school_email:             'school_email',
  personal_email:           'personal_email',
  student_remarks:          'student_remarks',
  // Father
  father_name:              'father_name',
  father_mobile:            'father_mobile',
  father_email:             'father_email',
  father_occupation:        'father_occupation',
  father_occupation_details:'father_occupation_details',
  father_photo_url:         'father_photo',
  father_aadhar_no:         'father_aadhar_no',
  father_aadhar_front:      'father_aadhar_front',
  father_aadhar_back:       'father_aadhar_back',
  // Mother
  mother_name:              'mother_name',
  mother_mobile:            'mother_mobile',
  mother_email:             'mother_email',
  mother_occupation:        'mother_occupation',
  mother_occupation_details:'mother_occupation_details',
  mother_photo_url:         'mother_photo',
  mother_aadhar_no:         'mother_aadhar_no',
  mother_aadhar_front:      'mother_aadhar_front',
  mother_aadhar_back:       'mother_aadhar_back',
  // Guardian
  guardian_name:            'guardian_name',
  guardian_mobile:          'guardian_mobile',
  guardian_relation:        'guardian_relation',
  guardian_address:         'guardian_address',
  guardian_photo:           'guardian_photo',
  // Address
  address_line1:            'current_address',
  city:                     'current_city',
  state:                    'current_state',
  pincode:                  'current_pincode',
  perm_address:             'permanent_address',
  perm_city:                'permanent_city',
  perm_state:               'permanent_state',
  perm_pincode:             'permanent_pincode',
  // Previous school
  prev_school_name:         'previous_school',
  prev_board:               'previous_board',
  prev_class:               'previous_class',
  tc_no:                    'tc_number',
  tc_date:                  'tc_date',
  // Documents
  last_tc:                  'last_tc',
  admission_form:           'admission_form',
  affidavit:                'affidavit',
  // Other
  admission_date:           'admission_date',
  status:                   'status',
  is_pre_registered:        'is_pre_registered',
  pre_registration_no:      'pre_registration_no',
};

// Aliases that SELECT uses so frontend receives expected field names
const SELECT_ALIASES = `
  st.*,
  st.dob            AS date_of_birth,
  st.photo          AS photo_url,
  st.father_photo   AS father_photo_url,
  st.mother_photo   AS mother_photo_url,
  st.current_address  AS address_line1,
  st.current_city     AS city,
  st.current_state    AS state,
  st.current_pincode  AS pincode,
  st.previous_school  AS prev_school_name,
  st.previous_board   AS prev_board,
  st.previous_class   AS prev_class,
  st.tc_number        AS tc_no,
  c.name   AS class_name,
  sec.name AS section_name,
  s.name   AS school_name
`;

const generateEnrollmentNo = async (schoolId, academicYear) => {
  const school = await query(
    'SELECT enrollment_prefix, enrollment_start, enrollment_year_format FROM schools WHERE id = $1',
    [schoolId]
  );
  const row     = school.rows[0] || {};
  const prefix  = row.enrollment_prefix || 'STU';
  const start   = parseInt(row.enrollment_start || '1', 10);
  const yearFmt = row.enrollment_year_format || 'YYYY-YY';

  let yearPart = '';
  if (academicYear) {
    yearPart = yearFmt === 'YYYY-YY' ? academicYear.substring(0, 7) : academicYear.substring(0, 4);
  }

  const last = await query(
    `SELECT enrollment_no FROM students WHERE school_id = $1 AND academic_year = $2 ORDER BY id DESC LIMIT 1`,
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

    let q = `SELECT ${SELECT_ALIASES}
             FROM students st
             LEFT JOIN classes  c   ON st.class_id   = c.id
             LEFT JOIN sections sec ON st.section_id = sec.id
             LEFT JOIN schools  s   ON st.school_id  = s.id
             WHERE 1=1`;

    if (school_id) { params.push(school_id);    q += ` AND st.school_id   = $${params.length}`; }
    if (class_id)  { params.push(class_id);     q += ` AND st.class_id    = $${params.length}`; }
    if (section_id){ params.push(section_id);   q += ` AND st.section_id  = $${params.length}`; }
    if (status)    { params.push(status);        q += ` AND st.status      = $${params.length}`; }
    if (academic_year) { params.push(academic_year); q += ` AND st.academic_year = $${params.length}`; }

    if (search) {
      params.push(`%${search}%`);
      q += ` AND (st.first_name    ILIKE $${params.length}
                OR st.last_name     ILIKE $${params.length}
                OR st.enrollment_no ILIKE $${params.length}
                OR st.sr_no         ILIKE $${params.length}
                OR st.father_name   ILIKE $${params.length}
                OR st.mobile        ILIKE $${params.length}
                OR st.school_email  ILIKE $${params.length}
                OR st.personal_email ILIKE $${params.length})`;
    }

    if (isTeacher) {
      params.push(req.user.id);
      q += ` AND sec.class_teacher_id = $${params.length}`;
    }

    const countRes = await query(`SELECT COUNT(*) FROM (${q}) AS sub`, params);
    const total    = parseInt(countRes.rows[0].count, 10);

    q += ` ORDER BY c.display_order ASC, sec.name ASC, st.first_name ASC`;
    params.push(parseInt(limit));  q += ` LIMIT $${params.length}`;
    params.push(offset);           q += ` OFFSET $${params.length}`;

    const result = await query(q, params);
    res.json({
      success: true,
      students: result.rows,
      pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / parseInt(limit)) },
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
      `SELECT ${SELECT_ALIASES}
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

    const { class_id, section_id, academic_year, first_name } = req.body;

    if (!first_name || !class_id || !section_id || !academic_year) {
      return res.status(400).json({
        success: false,
        message: 'First name, class, section, and academic year are required',
      });
    }

    const enrollment_no = await generateEnrollmentNo(school_id, academic_year);

    // Build INSERT dynamically using FIELD_MAP
    const cols = ['school_id', 'class_id', 'section_id', 'enrollment_no', 'academic_year', 'created_by'];
    const vals = [school_id, parseInt(class_id), parseInt(section_id), enrollment_no, academic_year, req.user.id];

    for (const [reqField, dbCol] of Object.entries(FIELD_MAP)) {
      const v = req.body[reqField];
      if (v !== undefined && v !== null && v !== '') {
        // Avoid duplicating the required fields already added above
        if (['class_id', 'section_id', 'academic_year', 'first_name'].includes(reqField)) continue;
        cols.push(dbCol);
        // Handle boolean fields explicitly
        vals.push(typeof v === 'boolean' ? v : v);
      }
    }

    // first_name is in FIELD_MAP but skipped above — add it now
    if (!cols.includes('first_name')) {
      cols.push('first_name');
      vals.push(first_name.trim());
    }

    const placeholders = vals.map((_, i) => `$${i + 1}`).join(', ');
    const result = await query(
      `INSERT INTO students (${cols.join(', ')}) VALUES (${placeholders}) RETURNING *`,
      vals
    );

    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id) VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'CREATE_STUDENT', 'students', JSON.stringify({ id: result.rows[0].id, enrollment_no }), school_id]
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

    const setClauses = [];
    const params     = [];

    for (const [reqField, dbCol] of Object.entries(FIELD_MAP)) {
      if (req.body[reqField] !== undefined) {
        params.push(req.body[reqField]);
        setClauses.push(`${dbCol} = $${params.length}`);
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
      `INSERT INTO activity_logs (user_id, action, module, old_data, new_data, school_id) VALUES ($1,$2,$3,$4,$5,$6)`,
      [req.user.id, 'UPDATE_STUDENT', 'students',
       JSON.stringify({ id: existing.rows[0].id }),
       JSON.stringify({ id: result.rows[0].id }),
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
      `INSERT INTO activity_logs (user_id, action, module, old_data, new_data, school_id) VALUES ($1,$2,$3,$4,$5,$6)`,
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

module.exports = { getAllStudents, getStudent, createStudent, updateStudent, updateStudentStatus };
