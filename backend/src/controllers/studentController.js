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

const generateEnrollmentNo = async (schoolId) => {
  try {
    const schoolData = await query(
      'SELECT enrollment_prefix, enrollment_start, enrollment_year_format FROM schools WHERE id = $1',
      [schoolId]
    );

    if (schoolData.rows.length === 0) return null;

    const prefix    = schoolData.rows[0].enrollment_prefix    || '';
    const startNum  = parseInt(schoolData.rows[0].enrollment_start) || 1001;
    const yearFormat = schoolData.rows[0].enrollment_year_format || 'none';

    const lastStudent = await query(
      'SELECT enrollment_no FROM students WHERE school_id = $1 ORDER BY id DESC LIMIT 1',
      [schoolId]
    );

    let nextNum = startNum;

    if (lastStudent.rows.length > 0 && lastStudent.rows[0].enrollment_no) {
      const lastNo = lastStudent.rows[0].enrollment_no;
      // Strip known prefix so we reliably land on the sequence segment
      const withoutPrefix = prefix && lastNo.startsWith(prefix + '/')
        ? lastNo.slice(prefix.length + 1)
        : lastNo;
      const numStr  = withoutPrefix.split('/')[0];
      const lastNum = parseInt(numStr, 10);
      if (!isNaN(lastNum) && lastNum >= startNum) {
        nextNum = lastNum + 1;
      }
    }

    const parts = [];
    if (prefix) parts.push(prefix);
    parts.push(nextNum.toString());
    if (yearFormat === 'last2') parts.push(new Date().getFullYear().toString().slice(-2));
    if (yearFormat === 'full')  parts.push(new Date().getFullYear().toString());

    return parts.join('/');
  } catch (error) {
    console.error('Enrollment error:', error);
    return null;
  }
};

const getAllStudents = async (req, res) => {
  try {
    const { class_id, section_id, status, search } = req.query;
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const schoolId     = isSuperAdmin ? req.query.school_id : req.user.school_id;

    const conditions = [];
    const params     = [];
    let   idx        = 1;

    if (schoolId) {
      conditions.push(`st.school_id = $${idx++}`);
      params.push(schoolId);
    }

    if (class_id)   { conditions.push(`st.class_id = $${idx++}`);   params.push(class_id); }
    if (section_id) { conditions.push(`st.section_id = $${idx++}`); params.push(section_id); }
    if (status)     { conditions.push(`st.status = $${idx++}`);      params.push(status); }
    if (search) {
      conditions.push(
        `(st.first_name ILIKE $${idx} OR st.last_name ILIKE $${idx} OR st.enrollment_no ILIKE $${idx})`
      );
      params.push(`%${search}%`);
      idx++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await query(
      `SELECT ${SELECT_ALIASES}
       FROM students st
       LEFT JOIN classes  c   ON st.class_id   = c.id
       LEFT JOIN sections sec ON st.section_id = sec.id
       LEFT JOIN schools  s   ON st.school_id  = s.id
       ${whereClause}
       ORDER BY st.sr_no ASC, st.id ASC`,
      params
    );

    res.json({ success: true, students: result.rows, total: result.rows.length });
  } catch (error) {
    console.error('getAllStudents error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const getStudent = async (req, res) => {
  try {
    const { id }       = req.params;
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const schoolId     = req.user.school_id;

    const sql = isSuperAdmin
      ? `SELECT ${SELECT_ALIASES}
         FROM students st
         LEFT JOIN classes  c   ON st.class_id   = c.id
         LEFT JOIN sections sec ON st.section_id = sec.id
         LEFT JOIN schools  s   ON st.school_id  = s.id
         WHERE st.id = $1`
      : `SELECT ${SELECT_ALIASES}
         FROM students st
         LEFT JOIN classes  c   ON st.class_id   = c.id
         LEFT JOIN sections sec ON st.section_id = sec.id
         LEFT JOIN schools  s   ON st.school_id  = s.id
         WHERE st.id = $1 AND st.school_id = $2`;

    const result = await query(sql, isSuperAdmin ? [id] : [id, schoolId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    res.json({ success: true, student: result.rows[0] });
  } catch (error) {
    console.error('getStudent error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const createStudent = async (req, res) => {
  try {
    const schoolId = req.user.role_name === 'Super Admin'
      ? (req.body.school_id || req.user.school_id)
      : req.user.school_id;
    const body = req.body;

    const cols = ['school_id', 'class_id', 'section_id', 'enrollment_no'];
    const vals = [schoolId, body.class_id || null, body.section_id || null, null];

    for (const [frontKey, dbCol] of Object.entries(FIELD_MAP)) {
      if (body[frontKey] !== undefined && !cols.includes(dbCol)) {
        cols.push(dbCol);
        vals.push(body[frontKey]);
      }
    }

    vals[3] = await generateEnrollmentNo(schoolId);

    const placeholders = vals.map((_, i) => `$${i + 1}`).join(', ');
    const result = await query(
      `INSERT INTO students (${cols.join(', ')}) VALUES (${placeholders}) RETURNING *`,
      vals
    );

    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id) VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'CREATE_STUDENT', 'students', JSON.stringify(result.rows[0]), schoolId]
    );

    res.status(201).json({ success: true, message: 'Student created successfully!', student: result.rows[0] });
  } catch (error) {
    console.error('createStudent error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const updateStudent = async (req, res) => {
  try {
    const { id }   = req.params;
    const schoolId = req.user.school_id;
    const body     = req.body;

    const existing = await query(
      'SELECT * FROM students WHERE id = $1 AND school_id = $2',
      [id, schoolId]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    const updates = [];
    const vals    = [];
    let   idx     = 1;

    if (body.class_id   !== undefined) { updates.push(`class_id = $${idx++}`);   vals.push(body.class_id); }
    if (body.section_id !== undefined) { updates.push(`section_id = $${idx++}`); vals.push(body.section_id); }

    for (const [frontKey, dbCol] of Object.entries(FIELD_MAP)) {
      if (body[frontKey] !== undefined) {
        updates.push(`${dbCol} = $${idx++}`);
        vals.push(body[frontKey]);
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update' });
    }

    vals.push(id);
    const result = await query(
      `UPDATE students SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`,
      vals
    );

    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, new_data, school_id) VALUES ($1,$2,$3,$4,$5,$6)`,
      [req.user.id, 'UPDATE_STUDENT', 'students',
       JSON.stringify(existing.rows[0]),
       JSON.stringify(result.rows[0]),
       schoolId]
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
