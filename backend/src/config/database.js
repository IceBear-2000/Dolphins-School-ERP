const { Pool, types } = require('pg');
require('dotenv').config();

// Force DATE (oid 1082) to be returned as a string (YYYY-MM-DD)
types.setTypeParser(1082, (val) => val);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

pool.on('connect', () => {
  console.log('Database connected successfully!');
});

pool.on('error', (err) => {
  console.error('Database error:', err);
  process.exit(-1);
});

const query = async (text, params) => {
  const start = Date.now();
  const res = await pool.query(text, params);
  const duration = Date.now() - start;
  console.log('Query executed:', { text, duration, rows: res.rowCount });
  return res;
};

module.exports = { pool, query };
