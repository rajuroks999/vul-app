const { Pool, types } = require('pg');

// Return NUMERIC and BIGINT columns as JS numbers so JSON responses are clean.
types.setTypeParser(1700, (value) => parseFloat(value));
types.setTypeParser(20, (value) => parseInt(value, 10));

const pool = new Pool({
  host: process.env.DB_HOST || 'db',
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER || 'apextrust',
  password: process.env.DB_PASSWORD || 'apextrust_dev_password',
  database: process.env.DB_NAME || 'apextrust',
  max: 20,
  idleTimeoutMillis: 30000,
});

async function waitForDb(retries = 40, delayMs = 1000) {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await pool.query('SELECT 1');
      console.log('Database connection established');
      return;
    } catch (err) {
      console.log(`Waiting for database (${attempt}/${retries}): ${err.message}`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw new Error('Could not connect to PostgreSQL');
}

async function ensureSchema() {
  const fs = require('fs');
  const path = require('path');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
  console.log('Database schema ensured');
}

module.exports = { pool, waitForDb, ensureSchema };
