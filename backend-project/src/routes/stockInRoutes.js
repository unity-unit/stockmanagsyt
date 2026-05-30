const router = require('express').Router();
const { pool } = require('../db');
const { authRequired } = require('../middleware/authRequired');

// Insert only (exam rule)
router.get('/', authRequired, async (req, res) => {
  const [rows] = await pool.query(
    `SELECT si.*, sp.Name AS SparePartName, sp.Category
     FROM Stock_In si
     JOIN Spare_Part sp ON sp.SparePartId = si.SparePartId
     ORDER BY si.StockInDate DESC, si.StockInId DESC`
  );
  res.json(rows);
});

router.post('/', authRequired, async (req, res) => {
  const { SparePartId, StockInQuantity, StockInDate } = req.body;
  if (!SparePartId || !StockInQuantity || !StockInDate) {
    return res.status(400).json({ message: 'SparePartId, StockInQuantity, StockInDate are required' });
  }

  const qty = Number(StockInQuantity);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.query(
      'INSERT INTO Stock_In (SparePartId, StockInQuantity, StockInDate) VALUES (?, ?, ?)',
      [SparePartId, qty, StockInDate]
    );

    // Update stored quantity in Spare_Part
    await conn.query('UPDATE Spare_Part SET Quantity = Quantity + ? WHERE SparePartId = ?', [qty, SparePartId]);

    const [sp] = await conn.query('SELECT UnitPrice FROM Spare_Part WHERE SparePartId = ?', [SparePartId]);
    const unitPrice = Number(sp[0].UnitPrice);
    await conn.query(
      'UPDATE Spare_Part SET TotalPrice = Quantity * ? WHERE SparePartId = ?',
      [unitPrice, SparePartId]
    );

    await conn.commit();
    res.status(201).json({ message: 'Stock-in inserted' });
  } catch (e) {
    await conn.rollback();
    res.status(500).json({ message: 'Stock-in failed', error: String(e.message || e) });
  } finally {
    conn.release();
  }
});

module.exports = router;

