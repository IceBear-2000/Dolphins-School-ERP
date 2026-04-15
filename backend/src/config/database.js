const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

pool.on('connect', () => {
  console.log('Database se connection ho gaya!');
});

pool.on('error', (err) => {
  console.error('Database error:', err);
  process.exit(-1);
});

const query = async (text, params) => {
  const start = Date.now();
  const res = await pool.query(text, params);
  const duration = Date.now() - start;
  console.log('Query chali:', { text, duration, rows: res.rowCount });
  return res;
};

module.exports = { pool, query };