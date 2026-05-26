const express = require('express');
const router = express.Router();
const pool = require('../config/db');

router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM task_category WHERE status = 1 ORDER BY sort_order ASC');
    res.json({ code: 0, message: '成功', data: rows });
  } catch (err) {
    res.json({ code: -1, message: '获取失败' });
  }
});

module.exports = router;