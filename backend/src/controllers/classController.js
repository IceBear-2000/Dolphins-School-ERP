const { query } = require('../config/database');

// ─── Classes ──────────────────────────────────────────────────────────────────

const getAllClasses = async (req, res) => {
  try {
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const school_id = isSuperAdmin ? req.query.school_id : req.user.school_id;

    let q = `SELECT c.*, s.name as school_name,
              COUNT(DISTINCT sec.id) as section_count
             FROM classes c
             LEFT JOIN schools s ON c.school_id = s.id
             LEFT JOIN sections sec ON sec.class_id = c.id
             WHERE 1=1`;
    const params = [];

    if (school_id) {
      params.push(school_id);
      q += ` AND c.school_id = $${params.length}`;
    }

    q += ` GROUP BY c.id, s.name ORDER BY c.display_order ASC, c.name ASC`;

    const result = await query(q, params);
    res.json({ success: true, classes: result.rows });
  } catch (error) {
    console.error('getAllClasses error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const createClass = async (req, res) => {
  try {
    const { name, display_order, school_id } = req.body;
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const assignedSchoolId = isSuperAdmin ? school_id : req.user.school_id;

    if (!name || !assignedSchoolId) {
      return res.status(400).json({ success: false, message: 'Class name and school are required' });
    }

    const existing = await query(
      'SELECT id FROM classes WHERE LOWER(name) = LOWER($1) AND school_id = $2',
      [name, assignedSchoolId]
    );
    if (existing.rows.length > 0) {
      return res.status(400).json({ success: false, message: 'Class already exists in this school' });
    }

    const result = await query(
      `INSERT INTO classes (school_id, name, display_order)
       VALUES ($1, $2, $3) RETURNING *`,
      [assignedSchoolId, name, display_order || 0]
    );

    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'CREATE_CLASS', 'classes', JSON.stringify(result.rows[0]), assignedSchoolId]
    );

    res.status(201).json({ success: true, message: 'Class created successfully!', class: result.rows[0] });
  } catch (error) {
    console.error('createClass error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const updateClass = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, display_order, is_active } = req.body;

    const existing = await query('SELECT * FROM classes WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Class not found' });
    }

    const result = await query(
      `UPDATE classes SET
        name = COALESCE($1, name),
        display_order = COALESCE($2, display_order),
        is_active = COALESCE($3, is_active)
       WHERE id = $4 RETURNING *`,
      [name, display_order, is_active, id]
    );

    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [req.user.id, 'UPDATE_CLASS', 'classes',
       JSON.stringify(existing.rows[0]),
       JSON.stringify(result.rows[0]),
       existing.rows[0].school_id]
    );

    res.json({ success: true, message: 'Class updated successfully!', class: result.rows[0] });
  } catch (error) {
    console.error('updateClass error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const deleteClass = async (req, res) => {
  try {
    const { id } = req.params;

    const studentsCheck = await query(
      "SELECT COUNT(*) FROM students WHERE class_id = $1 AND status = 'active'", [id]
    );
    if (parseInt(studentsCheck.rows[0].count) > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete class — ${studentsCheck.rows[0].count} active student(s) enrolled`
      });
    }

    const classData = await query('SELECT * FROM classes WHERE id = $1', [id]);
    await query('DELETE FROM sections WHERE class_id = $1', [id]);
    await query('DELETE FROM classes WHERE id = $1', [id]);

    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, school_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'DELETE_CLASS', 'classes', JSON.stringify(classData.rows[0]), classData.rows[0].school_id]
    );

    res.json({ success: true, message: 'Class deleted successfully!' });
  } catch (error) {
    console.error('deleteClass error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// ─── Sections ─────────────────────────────────────────────────────────────────

const getAllSections = async (req, res) => {
  try {
    const { class_id, school_id } = req.query;
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const assignedSchoolId = isSuperAdmin ? school_id : req.user.school_id;

    let q = `SELECT sec.*, c.name as class_name,
              u.name as class_teacher_name,
              COUNT(DISTINCT st.id) as student_count
             FROM sections sec
             LEFT JOIN classes c ON sec.class_id = c.id
             LEFT JOIN users u ON sec.class_teacher_id = u.id
             LEFT JOIN students st ON st.section_id = sec.id AND st.status = 'active'
             WHERE 1=1`;
    const params = [];

    if (class_id) {
      params.push(class_id);
      q += ` AND sec.class_id = $${params.length}`;
    }

    if (assignedSchoolId) {
      params.push(assignedSchoolId);
      q += ` AND sec.school_id = $${params.length}`;
    }

    q += ` GROUP BY sec.id, c.name, c.display_order, u.name ORDER BY c.display_order ASC, sec.name ASC`;

    const result = await query(q, params);
    res.json({ success: true, sections: result.rows });
  } catch (error) {
    console.error('getAllSections error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const createSection = async (req, res) => {
  try {
    const { class_id, name, class_teacher_id, max_students, school_id } = req.body;
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const assignedSchoolId = isSuperAdmin ? school_id : req.user.school_id;

    if (!class_id || !name) {
      return res.status(400).json({ success: false, message: 'Class and section name are required' });
    }

    const existing = await query(
      'SELECT id FROM sections WHERE LOWER(name) = LOWER($1) AND class_id = $2',
      [name, class_id]
    );
    if (existing.rows.length > 0) {
      return res.status(400).json({ success: false, message: 'Section already exists in this class' });
    }

    const result = await query(
      `INSERT INTO sections (class_id, school_id, name, class_teacher_id, max_students)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [class_id, assignedSchoolId, name, class_teacher_id || null, max_students || 40]
    );

    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'CREATE_SECTION', 'classes', JSON.stringify(result.rows[0]), assignedSchoolId]
    );

    res.status(201).json({ success: true, message: 'Section created successfully!', section: result.rows[0] });
  } catch (error) {
    console.error('createSection error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const updateSection = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, class_teacher_id, max_students, is_active } = req.body;

    const existing = await query('SELECT * FROM sections WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Section not found' });
    }

    const result = await query(
      `UPDATE sections SET
        name = COALESCE($1, name),
        class_teacher_id = COALESCE($2, class_teacher_id),
        max_students = COALESCE($3, max_students),
        is_active = COALESCE($4, is_active)
       WHERE id = $5 RETURNING *`,
      [name, class_teacher_id, max_students, is_active, id]
    );

    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [req.user.id, 'UPDATE_SECTION', 'classes',
       JSON.stringify(existing.rows[0]),
       JSON.stringify(result.rows[0]),
       existing.rows[0].school_id]
    );

    res.json({ success: true, message: 'Section updated successfully!', section: result.rows[0] });
  } catch (error) {
    console.error('updateSection error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const deleteSection = async (req, res) => {
  try {
    const { id } = req.params;

    const studentsCheck = await query(
      "SELECT COUNT(*) FROM students WHERE section_id = $1 AND status = 'active'", [id]
    );
    if (parseInt(studentsCheck.rows[0].count) > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete section — ${studentsCheck.rows[0].count} active student(s) enrolled`
      });
    }

    const sectionData = await query('SELECT * FROM sections WHERE id = $1', [id]);
    await query('DELETE FROM sections WHERE id = $1', [id]);

    await query(
      `INSERT INTO activity_logs (user_id, action, module, old_data, school_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'DELETE_SECTION', 'classes', JSON.stringify(sectionData.rows[0]), sectionData.rows[0].school_id]
    );

    res.json({ success: true, message: 'Section deleted successfully!' });
  } catch (error) {
    console.error('deleteSection error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = {
  getAllClasses, createClass, updateClass, deleteClass,
  getAllSections, createSection, updateSection, deleteSection,
};
