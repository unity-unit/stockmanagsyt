const router = require('express').Router();
const { pool } = require('../db');
const { authRequired } = require('../middleware/authRequired');

// CRUD for Spare_Part (exam: insert on forms; we’ll allow full CRUD here safely, but UI can restrict)
router.get('/', authRequired, async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM Spare_Part ORDER BY SparePartId DESC');
  res.json(rows);
});

router.post('/', authRequired, async (req, res) => {
  const { Name, Category, Quantity, UnitPrice } = req.body;
  if (!Name || !Category) return res.status(400).json({ message: 'Name and Category required' });

  const qty = Number(Quantity ?? 0);
  const unitPrice = Number(UnitPrice ?? 0);
  const total = qty * unitPrice;

  const [result] = await pool.query(
    'INSERT INTO Spare_Part (Name, Category, Quantity, UnitPrice, TotalPrice) VALUES (?, ?, ?, ?, ?)',
    [Name, Category, qty, unitPrice, total]
  );

  res.status(201).json({ message: 'Inserted', id: result.insertId });
});

module.exports = router;

