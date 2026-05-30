const router = require('express').Router();
const { pool } = require('../db');
const { authRequired } = require('../middleware/authRequired');

// Insert / update / delete only for Stock_Out (exam rule)
router.get('/', authRequired, async (req, res) => {
  const [rows] = await pool.query(
    `SELECT so.*, sp.Name AS SparePartName, sp.Category
     FROM Stock_Out so
     JOIN Spare_Part sp ON sp.SparePartId = so.SparePartId
     ORDER BY so.StockOutDate DESC, so.StockOutId DESC`
  );
  res.json(rows);
});

router.post('/', authRequired, async (req, res) => {
  const { SparePartId, StockOutQuantity, StockOutUnitPrice, StockOutDate } = req.body;
  if (!SparePartId || !StockOutQuantity || !StockOutUnitPrice || !StockOutDate) {
    return res.status(400).json({ message: 'SparePartId, StockOutQuantity, StockOutUnitPrice, StockOutDate are required' });
  }

  const qty = Number(StockOutQuantity);
  const unitPrice = Number(StockOutUnitPrice);
  const total = qty * unitPrice;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Check availability
    const [sp] = await conn.query('SELECT Quantity FROM Spare_Part WHERE SparePartId = ?', [SparePartId]);
    if (!sp.length) return res.status(404).json({ message: 'Spare part not found' });
    if (sp[0].Quantity < qty) {
      return res.status(400).json({ message: 'Insufficient stored quantity' });
    }

    await conn.query(
      'INSERT INTO Stock_Out (SparePartId, StockOutQuantity, StockOutUnitPrice, StockOutTotalPrice, StockOutDate) VALUES (?, ?, ?, ?, ?)',
      [SparePartId, qty, unitPrice, total, StockOutDate]
    );

    await conn.query('UPDATE Spare_Part SET Quantity = Quantity - ? WHERE SparePartId = ?', [qty, SparePartId]);

    // Recompute TotalPrice using stored UnitPrice
    const [sp2] = await conn.query('SELECT UnitPrice FROM Spare_Part WHERE SparePartId = ?', [SparePartId]);
    const updatedUnitPrice = Number(sp2[0].UnitPrice);
    await conn.query(
      'UPDATE Spare_Part SET TotalPrice = Quantity * ? WHERE SparePartId = ?',
      [updatedUnitPrice, SparePartId]
    );

    await conn.commit();
    res.status(201).json({ message: 'Stock-out inserted' });
  } catch (e) {
    await conn.rollback();
    res.status(500).json({ message: 'Stock-out failed', error: String(e.message || e) });
  } finally {
    conn.release();
  }
});

router.put('/:id', authRequired, async (req, res) => {
  const { id } = req.params;
  const { SparePartId, StockOutQuantity, StockOutUnitPrice, StockOutDate } = req.body;

  const qty = Number(StockOutQuantity);
  const unitPrice = Number(StockOutUnitPrice);
  const total = qty * unitPrice;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [existingRows] = await conn.query('SELECT * FROM Stock_Out WHERE StockOutId = ?', [id]);
    if (!existingRows.length) return res.status(404).json({ message: 'Stock-out record not found' });
    const existing = existingRows[0];

    // Restore old quantity
    await conn.query('UPDATE Spare_Part SET Quantity = Quantity + ? WHERE SparePartId = ?', [existing.StockOutQuantity, existing.SparePartId]);

    // Apply new quantity (can be different SparePartId)
    const targetSpId = SparePartId ?? existing.SparePartId;

    const [sp] = await conn.query('SELECT Quantity FROM Spare_Part WHERE SparePartId = ?', [targetSpId]);
    if (sp[0].Quantity < qty) return res.status(400).json({ message: 'Insufficient stored quantity' });

    await conn.query(
      'UPDATE Stock_Out SET SparePartId=?, StockOutQuantity=?, StockOutUnitPrice=?, StockOutTotalPrice=?, StockOutDate=? WHERE StockOutId=?',
      [targetSpId, qty, unitPrice, total, StockOutDate ?? existing.StockOutDate, id]
    );

    await conn.query('UPDATE Spare_Part SET Quantity = Quantity - ? WHERE SparePartId = ?', [qty, targetSpId]);

    const [sp2] = await conn.query('SELECT UnitPrice FROM Spare_Part WHERE SparePartId = ?', [targetSpId]);
    const updatedUnitPrice = Number(sp2[0].UnitPrice);
    await conn.query('UPDATE Spare_Part SET TotalPrice = Quantity * ? WHERE SparePartId = ?', [updatedUnitPrice, targetSpId]);

    await conn.commit();
    res.json({ message: 'Stock-out updated' });
  } catch (e) {
    await conn.rollback();
    res.status(500).json({ message: 'Stock-out update failed', error: String(e.message || e) });
  } finally {
    conn.release();
  }
});

router.delete('/:id', authRequired, async (req, res) => {
  const { id } = req.params;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [existingRows] = await conn.query('SELECT * FROM Stock_Out WHERE StockOutId = ?', [id]);
    if (!existingRows.length) return res.status(404).json({ message: 'Stock-out record not found' });
    const existing = existingRows[0];

    // Restore quantity
    await conn.query('UPDATE Spare_Part SET Quantity = Quantity + ? WHERE SparePartId = ?', [existing.StockOutQuantity, existing.SparePartId]);

    await conn.query('DELETE FROM Stock_Out WHERE StockOutId = ?', [id]);

    const [sp] = await conn.query('SELECT UnitPrice FROM Spare_Part WHERE SparePartId = ?', [existing.SparePartId]);
    const unitPrice = Number(sp[0].UnitPrice);
    await conn.query('UPDATE Spare_Part SET TotalPrice = Quantity * ? WHERE SparePartId = ?', [unitPrice, existing.SparePartId]);

    await conn.commit();
    res.json({ message: 'Stock-out deleted' });
  } catch (e) {
    await conn.rollback();
    res.status(500).json({ message: 'Delete failed', error: String(e.message || e) });
  } finally {
    conn.release();
  }
});

module.exports = router;

