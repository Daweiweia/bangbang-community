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

// 管理员权限验证
const adminAuth = async (req, res, next) => {
  await auth(req, res, () => {
    if (req.user.userId !== 1) {  // 临时：userId=1 为管理员
      return res.json({ code: 403, message: '无权限' });
    }
    next();
  });
};

// ============ 数据统计 ============
router.get('/stats', adminAuth, async (req, res) => {
  try {
    const [[{ users }]] = await pool.query('SELECT COUNT(*) as users FROM users');
    const [[{ tasks }]] = await pool.query('SELECT COUNT(*) as tasks FROM tasks');
    const [[{ orders }]] = await pool.query('SELECT COUNT(*) as orders FROM orders');
    const [[{ completed }]] = await pool.query("SELECT COUNT(*) as completed FROM tasks WHERE status = 5");
    const [[{ pending }]] = await pool.query("SELECT COUNT(*) as pending FROM tasks WHERE status = 1");
    const [[{ revenue }]] = await pool.query('SELECT COALESCE(SUM(price), 0) as revenue FROM tasks WHERE status = 5');

    res.json({
      code: 0,
      data: { users, tasks, orders, completed, pending, revenue: parseFloat(revenue.revenue) }
    });
  } catch (err) {
    console.error(err);
    res.json({ code: -1, message: '获取失败' });
  }
});

// ============ 用户管理 ============
router.get('/users', adminAuth, async (req, res) => {
  try {
    const { keyword, page = 1, pageSize = 20, status } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(pageSize);

    let where = '1=1';
    let params = [];
    if (keyword) {
      where += ' AND (nickname LIKE ? OR phone LIKE ?)';
      params.push(`%${keyword}%`, `%${keyword}%`);
    }
    if (status !== undefined) {
      where += ' AND status = ?';
      params.push(status);
    }

    params.push(parseInt(pageSize), offset);
    const [rows] = await pool.query(`
      SELECT id, openid, nickname, avatar_url, phone, credit_score, balance, status, created_at
      FROM users WHERE ${where}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `, params);

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM users WHERE ${where}`, params.slice(0, -2));

    res.json({ code: 0, data: { total, rows } });
  } catch (err) {
    res.json({ code: -1, message: '获取失败' });
  }
});

router.put('/users/:id/status', adminAuth, async (req, res) => {
  try {
    const { status } = req.body;
    await pool.query('UPDATE users SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ code: 0, message: '更新成功' });
  } catch (err) {
    res.json({ code: -1, message: '操作失败' });
  }
});

router.put('/users/:id/credit', adminAuth, async (req, res) => {
  try {
    const { credit_score } = req.body;
    await pool.query('UPDATE users SET credit_score = ? WHERE id = ?', [credit_score, req.params.id]);
    res.json({ code: 0, message: '更新成功' });
  } catch (err) {
    res.json({ code: -1, message: '操作失败' });
  }
});

// ============ 任务管理 ============
router.get('/tasks', adminAuth, async (req, res) => {
  try {
    const { keyword, status, page = 1, pageSize = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(pageSize);

    let where = '1=1';
    let params = [];
    if (keyword) {
      where += ' AND (t.title LIKE ? OR t.description LIKE ?)';
      params.push(`%${keyword}%`, `%${keyword}%`);
    }
    if (status !== undefined) {
      where += ' AND t.status = ?';
      params.push(status);
    }

    params.push(parseInt(pageSize), offset);
    const [rows] = await pool.query(`
      SELECT t.*, u.nickname as publisher_name, c.name as category_name
      FROM tasks t
      LEFT JOIN users u ON t.user_id = u.id
      LEFT JOIN task_category c ON t.category_id = c.id
      WHERE ${where}
      ORDER BY t.created_at DESC
      LIMIT ? OFFSET ?
    `, params);

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM tasks t WHERE ${where}`, params.slice(0, -2));

    rows.forEach(row => {
      try { row.images = JSON.parse(row.images || '[]'); } catch (e) { row.images = []; }
    });

    res.json({ code: 0, data: { total, rows } });
  } catch (err) {
    res.json({ code: -1, message: '获取失败' });
  }
});

router.put('/tasks/:id/status', adminAuth, async (req, res) => {
  try {
    const { status } = req.body;
    await pool.query('UPDATE tasks SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ code: 0, message: '更新成功' });
  } catch (err) {
    res.json({ code: -1, message: '操作失败' });
  }
});

// ============ 订单管理 ============
router.get('/orders', adminAuth, async (req, res) => {
  try {
    const { page = 1, pageSize = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(pageSize);

    const [rows] = await pool.query(`
      SELECT o.*, t.title as task_title,
             p.nickname as publisher_name, r.nickname as receiver_name
      FROM orders o
      LEFT JOIN tasks t ON o.task_id = t.id
      LEFT JOIN users p ON o.publisher_id = p.id
      LEFT JOIN users r ON o.receiver_id = r.id
      ORDER BY o.created_at DESC
      LIMIT ? OFFSET ?
    `, [parseInt(pageSize), offset]);

    const [[{ total }]] = await pool.query('SELECT COUNT(*) as total FROM orders');

    res.json({ code: 0, data: { total, rows } });
  } catch (err) {
    res.json({ code: -1, message: '获取失败' });
  }
});

module.exports = router;
