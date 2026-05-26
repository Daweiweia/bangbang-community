const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const auth = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) return res.json({ code: 401, message: '未登录' });
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    res.json({ code: 401, message: 'token无效' });
  }
};

// 获取通知列表
router.get('/', auth, async (req, res) => {
  try {
    const { is_read, page = 1, pageSize = 20 } = req.query;
    let where = 'WHERE user_id = ?';
    let params = [req.user.userId];

    if (is_read !== undefined) {
      where += ' AND is_read = ?';
      params.push(is_read);
    }

    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    params.push(parseInt(pageSize), offset);

    const [rows] = await pool.query(`
      SELECT * FROM notifications
      ${where}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `, params);

    const [count] = await pool.query(`SELECT COUNT(*) as total FROM notifications ${where}`, params.slice(0, -2));

    res.json({ code: 0, message: '成功', data: { total: count[0].total, rows } });
  } catch (err) {
    res.json({ code: -1, message: '获取失败' });
  }
});

// 标记已读
router.put('/:id/read', auth, async (req, res) => {
  try {
    await pool.query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [req.params.id, req.user.userId]);
    res.json({ code: 0, message: '已读' });
  } catch (err) {
    res.json({ code: -1, message: '操作失败' });
  }
});

// 全部已读
router.put('/read-all', auth, async (req, res) => {
  try {
    await pool.query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.userId]);
    res.json({ code: 0, message: '已读' });
  } catch (err) {
    res.json({ code: -1, message: '操作失败' });
  }
});

// 获取未读数
router.get('/unread-count', auth, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0', [req.user.userId]);
    res.json({ code: 0, message: '成功', data: { count: rows[0].count } });
  } catch (err) {
    res.json({ code: -1, message: '获取失败' });
  }
});

module.exports = router;