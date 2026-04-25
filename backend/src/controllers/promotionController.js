const { query } = require('../config/database');

const getPromotionData = async (req, res) => {
  try {
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const assignedSchoolId = isSuperAdmin ? req.query.school_id : req.user.school_id;
    const { academic_year } = req.query;

    // Get all classes with student count
    const result = await query(
      `SELECT
        c.id as class_id, c.name as class_name, c.display_order,
        COUNT(st.id) as total_students,
        COUNT(CASE WHEN st.status = 'active' THEN 1 END) as active_students
       FROM classes c
       LEFT JOIN students st ON st.class_id = c.id
         AND st.school_id = $1
         AND st.academic_year = $2
       WHERE c.school_id = $1
       GROUP BY c.id, c.name, c.display_order
       ORDER BY c.display_order ASC`,
      [assignedSchoolId, academic_year]
    );

    res.json({ success: true, classes: result.rows });
  } catch (error) {
    console.error('getPromotionData error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const promoteStudents = async (req, res) => {
  try {
    const {
      from_class_id, to_class_id, to_section_id,
      student_ids, new_academic_year, school_id
    } = req.body;

    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const assignedSchoolId = isSuperAdmin ? school_id : req.user.school_id;

    if (!from_class_id || !to_class_id || !new_academic_year) {
      return res.status(400).json({
        success: false,
        message: 'From class, to class and new academic year are required'
      });
    }

    // Get students to promote
    let studentsQuery = `
      SELECT id FROM students
      WHERE class_id = $1
      AND school_id = $2
      AND status = 'active'
    `;
    let params = [from_class_id, assignedSchoolId];

    if (student_ids && student_ids.length > 0) {
      params.push(student_ids);
      studentsQuery += ` AND id = ANY($${params.length})`;
    }

    const students = await query(studentsQuery, params);

    if (students.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No active students found in selected class'
      });
    }

    // Promote each student
    let promotedCount = 0;
    for (const student of students.rows) {
      await query(
        `UPDATE students SET
          class_id = $1,
          section_id = $2,
          academic_year = $3,
          status = 'active',
          updated_at = CURRENT_TIMESTAMP
         WHERE id = $4`,
        [to_class_id, to_section_id || null, new_academic_year, student.id]
      );
      promotedCount++;
    }

    // Activity log
    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'PROMOTE_STUDENTS', 'promotions',
       JSON.stringify({
         from_class_id, to_class_id,
         promoted_count: promotedCount,
         new_academic_year
       }),
       assignedSchoolId]
    );

    res.json({
      success: true,
      message: `${promotedCount} student(s) promoted successfully!`,
      promoted_count: promotedCount
    });
  } catch (error) {
    console.error('promoteStudents error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const detainStudents = async (req, res) => {
  try {
    const { student_ids, academic_year, school_id } = req.body;
    const isSuperAdmin = req.user.role_name === 'Super Admin';
    const assignedSchoolId = isSuperAdmin ? school_id : req.user.school_id;

    if (!student_ids || student_ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select students to detain'
      });
    }

    for (const studentId of student_ids) {
      await query(
        `UPDATE students SET
          status = 'detained',
          updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [studentId]
      );
    }

    await query(
      `INSERT INTO activity_logs (user_id, action, module, new_data, school_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.user.id, 'DETAIN_STUDENTS', 'promotions',
       JSON.stringify({ student_ids, count: student_ids.length }),
       assignedSchoolId]
    );

    res.json({
      success: true,
      message: `${student_ids.length} student(s) detained successfully!`
    });
  } catch (error) {
    console.error('detainStudents error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = { getPromotionData, promoteStudents, detainStudents };
