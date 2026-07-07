require('dotenv').config();
const { pool } = require('./src/config/database');

async function migrate() {
  try {
    await pool.query(`
      ALTER TABLE schools
      ADD COLUMN IF NOT EXISTS subscription_amount NUMERIC(12,2);
    `);
    await pool.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT false,
      ADD COLUMN IF NOT EXISTS failed_attempts INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS locked_until TIMESTAMP;
    `);
    console.log('Migration complete: schools.subscription_amount, users.must_change_password, users.failed_attempts, users.locked_until ensured.');
  } catch (err) {
    console.error('Migration failed:', err.message);
  } finally {
    await pool.end();
  }
}

migrate();
