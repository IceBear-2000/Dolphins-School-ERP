require('dotenv').config();
const { pool } = require('./src/config/database');

async function migrate() {
  try {
    await pool.query(`
      ALTER TABLE schools
      ADD COLUMN IF NOT EXISTS subscription_amount NUMERIC(12,2);
    `);
    console.log('Migration complete: subscription_amount column added to schools table.');
  } catch (err) {
    console.error('Migration failed:', err.message);
  } finally {
    await pool.end();
  }
}

migrate();
