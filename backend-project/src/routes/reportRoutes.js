const router = require('express').Router();
const { pool } = require('../db');
const { authRequired } = require('../middleware/authRequired');

// Daily StockOut report
router.get('/stock-outs/daily', authRequired, async (req, res) => {
  const { date } = req.query; // YYYY-MM-DD
  if (!date) return res.status(400).json({ message: 'date query param required' });

  const [rows] = await pool.query(
    `SELECT so.*, sp.Name AS SparePartName, sp.Category
     FROM Stock_Out so
     JOIN Spare_Part sp ON sp.SparePartId = so.SparePartId
     WHERE so.StockOutDate = ?
     ORDER BY so.StockOutId DESC`,
    [date]
  );

  res.json(rows);
});

// Daily stock status composed by Spare part name, Stored Quantity, StockOut and remaining Quantity.
// remaining = Stored - StockOut for that date
router.get('/stock-status/daily', authRequired, async (req, res) => {
  const { date } = req.query;
  if (!date) return res.status(400).json({ message: 'date query param required' });

  const [rows] = await pool.query(
    `SELECT
        sp.Name AS SparePartName,
        sp.Quantity AS StoredQuantity,
        IFNULL(SUM(so.StockOutQuantity), 0) AS StockOutQuantityOnDate,
        (sp.Quantity - IFNULL(SUM(so.StockOutQuantity),0)) AS RemainingQuantity
     FROM Spare_Part sp
     LEFT JOIN Stock_Out so
        ON so.SparePartId = sp.SparePartId
        AND so.StockOutDate = ?
     GROUP BY sp.SparePartId, sp.Name, sp.Quantity
     ORDER BY sp.Name ASC`
    ,
    [date]
  );

  res.json(rows);
});

module.exports = router;

