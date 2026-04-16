const bcrypt = require('bcryptjs');
const { query } = require('./config/database');
require('dotenv').config({ path: '../.env' });

async function createSuperAdmin() {
  try {
    console.log('Creating Super Admin...');

    // Find Super Admin role ID
    const roleResult = await query(
      "SELECT id FROM roles WHERE name = 'Super Admin'"
    );

    if (roleResult.rows.length === 0) {
      console.log('Super Admin role not found!');
      return;
    }

    const roleId = roleResult.rows[0].id;

    // Encrypt password
    const password = 'Admin@12345';
    const hashedPassword = await bcrypt.hash(password, 12);

    // Insert Super Admin
    const userResult = await query(
      `INSERT INTO users
        (name, email, mobile, password, role_id, school_id, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, name, email`,
      [
        'Super Admin',
        'admin@schoolerp.com',
        '9999999999',
        hashedPassword,
        roleId,
        null,
        'active'
      ]
    );

    if (userResult.rows.length > 0) {
      console.log('Super Admin created successfully!');
      console.log('Email:', userResult.rows[0].email);
      console.log('Password: Admin@12345');
      console.log('Make sure to change this password later!');
    } else {
      console.log('Super Admin already exists!');
    }

    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

createSuperAdmin();
