// store-backend/server.js
const express = require('express');
const mysql   = require('mysql2');
const cors    = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// ─────────────────────────────────────────────
// MySQL Connection Pool
// ─────────────────────────────────────────────
const db = mysql.createPool({
  host:            process.env.DB_HOST     || 'localhost',
  user:            process.env.DB_USER     || 'root',
  password:        process.env.DB_PASSWORD || 'mysql123',
  database:        process.env.DB_NAME     || 'store',
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0
});

// Promisify pool query
const query = (sql, params) =>
  new Promise((resolve, reject) =>
    db.query(sql, params, (err, results) => (err ? reject(err) : resolve(results)))
  );

// ─────────────────────────────────────────────
// Primary Key map  (table → PK column name)
// ─────────────────────────────────────────────
const PK_MAP = {
  Customer:   'customer_id',
  Vendor:     'vendor_id',
  Category:   'category_id',
  Product:    'product_id',
  Orders:     'order_id',
  Order_Item: 'order_item_id',
  Payment:    'payment_id',
  Shipment:   'shipment_id',
  Review:     'review_id',
  Employee:   'EmployeeID'
};

// Tables the API is allowed to touch
const ALLOWED_TABLES = Object.keys(PK_MAP);

function validateTable(name) {
  return ALLOWED_TABLES.includes(name);
}

// ─────────────────────────────────────────────
// Health-check
// ─────────────────────────────────────────────
app.get('/', (_req, res) => res.json({ status: 'API Running ✅' }));

// ─────────────────────────────────────────────
// GET /api/db
// Returns every row of every table as one JSON
// object keyed by table name — mirrors the old
// localStorage structure the frontend expected.
// ─────────────────────────────────────────────
app.get('/api/db', async (_req, res) => {
  try {
    const db = {};
    for (const table of ALLOWED_TABLES) {
      db[table] = await query(`SELECT * FROM \`${table}\``);
    }
    res.json(db);
  } catch (err) {
    console.error('GET /api/db error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────
// GET /api/db/:table
// Returns all rows for a single table.
// ─────────────────────────────────────────────
app.get('/api/db/:table', async (req, res) => {
  const { table } = req.params;
  if (!validateTable(table))
    return res.status(400).json({ error: `Unknown table: ${table}` });

  try {
    const rows = await query(`SELECT * FROM \`${table}\``);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────
// POST /api/db/:table
// Insert a row.  Returns the inserted row with
// its new auto-increment primary key.
// ─────────────────────────────────────────────
app.post('/api/db/:table', async (req, res) => {
  const { table } = req.params;
  if (!validateTable(table))
    return res.status(400).json({ error: `Unknown table: ${table}` });

  const data = req.body;
  if (!data || Object.keys(data).length === 0)
    return res.status(400).json({ error: 'Request body is empty.' });

  try {
    const result = await query(`INSERT INTO \`${table}\` SET ?`, [data]);
    const pk     = PK_MAP[table];
    const newId  = result.insertId;

    // Fetch the full inserted row so the frontend gets exactly what MySQL stored
    const [newRow] = await query(
      `SELECT * FROM \`${table}\` WHERE \`${pk}\` = ?`,
      [newId]
    );
    res.status(201).json(newRow);
  } catch (err) {
    console.error(`POST /api/db/${table} error:`, err);
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────
// PUT /api/db/:table/:pkField/:pkVal
// Update a row by primary key.  Returns the
// updated row.
// ─────────────────────────────────────────────
app.put('/api/db/:table/:pkField/:pkVal', async (req, res) => {
  const { table, pkField, pkVal } = req.params;
  if (!validateTable(table))
    return res.status(400).json({ error: `Unknown table: ${table}` });

  const data = req.body;
  if (!data || Object.keys(data).length === 0)
    return res.status(400).json({ error: 'Request body is empty.' });

  try {
    await query(
      `UPDATE \`${table}\` SET ? WHERE \`${pkField}\` = ?`,
      [data, pkVal]
    );
    const [updatedRow] = await query(
      `SELECT * FROM \`${table}\` WHERE \`${pkField}\` = ?`,
      [pkVal]
    );
    res.json(updatedRow || { updated: true });
  } catch (err) {
    console.error(`PUT /api/db/${table} error:`, err);
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────
// DELETE /api/db/:table/:pkField/:pkVal
// Delete a row by primary key.
// ─────────────────────────────────────────────
app.delete('/api/db/:table/:pkField/:pkVal', async (req, res) => {
  const { table, pkField, pkVal } = req.params;
  if (!validateTable(table))
    return res.status(400).json({ error: `Unknown table: ${table}` });

  try {
    const result = await query(
      `DELETE FROM \`${table}\` WHERE \`${pkField}\` = ?`,
      [pkVal]
    );
    res.json({ deleted: result.affectedRows > 0 });
  } catch (err) {
    console.error(`DELETE /api/db/${table} error:`, err);
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────
// POST /api/db/query
// Execute an arbitrary SELECT / SHOW query.
// Returns { columns: [], rows: [] }.
// DDL and DML (INSERT / UPDATE / DELETE) are
// blocked for safety – use the CRUD endpoints.
// ─────────────────────────────────────────────
app.post('/api/db/query', async (req, res) => {
  let { sql: rawSql } = req.body;
  if (!rawSql) return res.status(400).json({ error: 'No SQL provided.' });

  const clean = rawSql.trim().replace(/;+$/, '').toUpperCase();

  // Block destructive statements
  const BLOCKED = ['INSERT', 'UPDATE', 'DELETE', 'DROP', 'TRUNCATE', 'ALTER', 'CREATE'];
  if (BLOCKED.some(kw => clean.startsWith(kw)))
    return res.status(403).json({
      error: 'Only SELECT and SHOW statements are allowed in the SQL Explorer.'
    });

  try {
    const [results, fields] = await new Promise((resolve, reject) =>
      db.query({ sql: rawSql, rowsAsArray: false }, (err, rows, cols) =>
        err ? reject(err) : resolve([rows, cols])
      )
    );

    const columns = Array.isArray(fields) ? fields.map(f => f.name) : Object.keys(results[0] || {});
    res.json({ columns, rows: results });
  } catch (err) {
    console.error('POST /api/db/query error:', err);
    res.status(400).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────
// Legacy dashboard endpoints (kept for compat)
// ─────────────────────────────────────────────
app.get('/dashboard/customers', async (_req, res) => {
  try {
    const [row] = await query('SELECT COUNT(*) AS total FROM Customer');
    res.json(row);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/dashboard/orders', async (_req, res) => {
  try {
    const [row] = await query('SELECT COUNT(*) AS total FROM Orders');
    res.json(row);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/dashboard/revenue', async (_req, res) => {
  try {
    const [row] = await query(
      "SELECT SUM(total_amount) AS revenue FROM Orders WHERE order_status='Confirmed'"
    );
    res.json(row);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─────────────────────────────────────────────
// Start server
// ─────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  // Verify DB connection on startup
  db.query('SELECT 1', err => {
    if (err) console.error('❌ MySQL connection failed:', err.message);
    else     console.log('✅ Connected to MySQL database.');
  });
});