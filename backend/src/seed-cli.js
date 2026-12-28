const { waitForDb, ensureSchema, pool } = require('./db');
const { seed } = require('./seed');

(async () => {
  try {
    await waitForDb();
    await ensureSchema();
    await seed();
  } catch (err) {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
