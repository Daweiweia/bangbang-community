const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

// 验证token中间件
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

// 创建任务
router.post('/', auth, async (req, res) => {
  try {
    const { category_id, title, description, images, price, location, latitude, longitude, expire_time } = req.body;

    if (!title || !price || !category_id) {
      return res.json({ code: 400, message: '缺少必填参数' });
    }

    if (price < 0.01) {
      return res.json({ code: 400, message: '价格不能低于0.01' });
    }

    const [result] = await pool.query(
      `INSERT INTO tasks (user_id, category_id, title, description, images, price, location, latitude, longitude, expire_time)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.userId, category_id, title, description || '', images || '[]', price, location || '', latitude || 0, longitude || 0, expire_time || null]
    );

    res.json({ code: 0, message: '发布成功', data: { id: result.insertId } });
  } catch (err) {
    console.error(err);
    res.json({ code: -1, message: '发布失败' });
  }
});

// 获取任务列表
router.get('/', async (req, res) => {
  try {
    const { category_id, status, keyword, page = 1, pageSize = 20, sort = 'newest', lat, lng } = req.query;

    let where = 'WHERE t.status IN (1,2,3)';
    let params = [];

    if (category_id) {
      where += ' AND t.category_id = ?';
      params.push(category_id);
    }

    if (status) {
      where += ' AND t.status = ?';
      params.push(status);
    }

    if (keyword) {
      where += ' AND (t.title LIKE ? OR t.description LIKE ?)';
      params.push(`%${keyword}%`, `%${keyword}%`);
    }

    // 排序
    let orderBy = 'ORDER BY t.created_at DESC';
    if (sort === 'price_high') orderBy = 'ORDER BY t.price DESC';
    if (sort === 'price_low') orderBy = 'ORDER BY t.price ASC';
    if (sort === 'expire') orderBy = 'ORDER BY t.expire_time ASC';

    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    
    let sql = `
      SELECT t.*, u.nickname as publisher_name, u.avatar_url as publisher_avatar, u.credit_score as publisher_credit,
             c.name as category_name, c.icon as category_icon,
             r.nickname as receiver_name
      FROM tasks t
      LEFT JOIN users u ON t.user_id = u.id
      LEFT JOIN task_category c ON t.category_id = c.id
      LEFT JOIN users r ON t.receiver_id = r.id
      ${where} ${orderBy}
      LIMIT ? OFFSET ?
    `;
    params.push(parseInt(pageSize), offset);

    const [rows] = await pool.query(sql, params);

    // 获取总数
    let countSql = `SELECT COUNT(*) as total FROM tasks t ${where}`;
    const [countResult] = await pool.query(countSql, params.slice(0, -2));
    const total = countResult[0].total;

    // 解析images
    rows.forEach(row => {
      try {
        row.images = JSON.parse(row.images || '[]');
      } catch (e) {
        row.images = [];
      }
    });

    res.json({
      code: 0,
      message: '成功',
      data: {
        total,
        pageNo: parseInt(page),
        pageSize: parseInt(pageSize),
        totalPages: Math.ceil(total / parseInt(pageSize)),
        rows
      }
    });
  } catch (err) {
    console.error(err);
    res.json({ code: -1, message: '获取失败' });
  }
});

// 获取任务详情
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT t.*, u.nickname as publisher_name, u.avatar_url as publisher_avatar, u.credit_score as publisher_credit,
             c.name as category_name, c.icon as category_icon,
             r.nickname as receiver_name, r.phone as receiver_phone
      FROM tasks t
      LEFT JOIN users u ON t.user_id = u.id
      LEFT JOIN task_category c ON t.category_id = c.id
      LEFT JOIN users r ON t.receiver_id = r.id
      WHERE t.id = ?
    `, [req.params.id]);

    if (rows.length === 0) {
      return res.json({ code: 404, message: '任务不存在' });
    }

    const task = rows[0];
    try {
      task.images = JSON.parse(task.images || '[]');
    } catch (e) {
      task.images = [];
    }

    // 获取发布者任务数
    const [taskCount] = await pool.query('SELECT COUNT(*) as count FROM tasks WHERE user_id = ?', [task.user_id]);
    task.publisher_task_count = taskCount[0].count;

    // 获取接单者接单数
    if (task.receiver_id) {
      const [acceptCount] = await pool.query('SELECT COUNT(*) as count FROM tasks WHERE receiver_id = ? AND status >= 3', [task.receiver_id]);
      task.receiver_accept_count = acceptCount[0].count;
    }

    res.json({ code: 0, message: '成功', data: task });
  } catch (err) {
    console.error(err);
    res.json({ code: -1, message: '获取失败' });
  }
});

// 接单
router.post('/:id/accept', auth, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM tasks WHERE id = ? FOR UPDATE', [req.params.id]);

    if (rows.length === 0) {
      return res.json({ code: 404, message: '任务不存在' });
    }

    const task = rows[0];

    if (task.status !== 1) {
      return res.json({ code: 400, message: '该任务已被人接单或已结束' });
    }

    if (task.user_id === req.user.userId) {
      return res.json({ code: 400, message: '不能接自己的任务' });
    }

    // 更新任务状态
    await pool.query('UPDATE tasks SET status = 2, receiver_id = ? WHERE id = ?', [req.user.userId, req.params.id]);

    // 创建订单
    await pool.query(
      'INSERT INTO orders (task_id, publisher_id, receiver_id, amount, status) VALUES (?, ?, ?, ?, 2)',
      [req.params.id, task.user_id, req.user.userId, task.price]
    );

    res.json({ code: 0, message: '接单成功' });
  } catch (err) {
    console.error(err);
    res.json({ code: -1, message: '接单失败' });
  }
});

// 开始任务（发布者确认）
router.post('/:id/start', auth, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.json({ code: 404, message: '任务不存在' });

    const task = rows[0];
    if (task.user_id !== req.user.userId) return res.json({ code: 403, message: '无权操作' });
    if (task.status !== 2) return res.json({ code: 400, message: '状态不对' });

    await pool.query('UPDATE tasks SET status = 3 WHERE id = ?', [req.params.id]);
    res.json({ code: 0, message: '已开始' });
  } catch (err) {
    res.json({ code: -1, message: '操作失败' });
  }
});

// 完成任务
router.post('/:id/complete', auth, async (req, res) => {
  try {
    const { proof_images } = req.body;
    const [rows] = await pool.query('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.json({ code: 404, message: '任务不存在' });

    const task = rows[0];
    if (task.receiver_id !== req.user.userId) return res.json({ code: 403, message: '无权操作' });
    if (task.status !== 3) return res.json({ code: 400, message: '状态不对' });

    await pool.query('UPDATE tasks SET status = 4 WHERE id = ?', [req.params.id]);
    await pool.query('UPDATE orders SET status = 3, completed_at = NOW(), proof_images = ? WHERE task_id = ?', [proof_images || '', req.params.id]);

    res.json({ code: 0, message: '已完成，等待发布者确认' });
  } catch (err) {
    res.json({ code: -1, message: '操作失败' });
  }
});

// 确认完成（发布者）
router.post('/:id/confirm', auth, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.json({ code: 404, message: '任务不存在' });

    const task = rows[0];
    if (task.user_id !== req.user.userId) return res.json({ code: 403, message: '无权操作' });
    if (task.status !== 4) return res.json({ code: 400, message: '状态不对' });

    await pool.query('UPDATE tasks SET status = 5 WHERE id = ?', [req.params.id]);
    await pool.query('UPDATE orders SET status = 3, completed_at = NOW() WHERE task_id = ?', [req.params.id]);

    // 放款给接单者
    await pool.query('UPDATE users SET balance = balance + ? WHERE id = ?', [task.price, task.receiver_id]);

    res.json({ code: 0, message: '已确认完成' });
  } catch (err) {
    res.json({ code: -1, message: '操作失败' });
  }
});

// 取消任务
router.post('/:id/cancel', auth, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.json({ code: 404, message: '任务不存在' });

    const task = rows[0];
    if (task.user_id !== req.user.userId) return res.json({ code: 403, message: '无权操作' });
    if (task.status > 2) return res.json({ code: 400, message: '已进行中无法取消' });

    await pool.query('UPDATE tasks SET status = 5 WHERE id = ?', [req.params.id]);
    res.json({ code: 0, message: '已取消' });
  } catch (err) {
    res.json({ code: -1, message: '操作失败' });
  }
});

// 获取我发布的任务
router.get('/my/published', auth, async (req, res) => {
  try {
    const { status, page = 1, pageSize = 20 } = req.query;
    let where = 'WHERE t.user_id = ?';
    let params = [req.user.userId];

    if (status) {
      where += ' AND t.status = ?';
      params.push(status);
    }

    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    params.push(parseInt(pageSize), offset);

    const [rows] = await pool.query(`
      SELECT t.*, c.name as category_name, r.nickname as receiver_name
      FROM tasks t
      LEFT JOIN task_category c ON t.category_id = c.id
      LEFT JOIN users r ON t.receiver_id = r.id
      ${where}
      ORDER BY t.created_at DESC
      LIMIT ? OFFSET ?
    `, params);

    const [count] = await pool.query(`SELECT COUNT(*) as total FROM tasks t ${where}`, params.slice(0, -2));

    rows.forEach(row => {
      try { row.images = JSON.parse(row.images || '[]'); } catch (e) { row.images = []; }
    });

    res.json({
      code: 0,
      message: '成功',
      data: { total: count[0].total, rows }
    });
  } catch (err) {
    res.json({ code: -1, message: '获取失败' });
  }
});

// 获取我接单的任务
router.get('/my/accepted', auth, async (req, res) => {
  try {
    const { status, page = 1, pageSize = 20 } = req.query;
    let where = 'WHERE t.receiver_id = ?';
    let params = [req.user.userId];

    if (status) {
      where += ' AND t.status = ?';
      params.push(status);
    }

    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    params.push(parseInt(pageSize), offset);

    const [rows] = await pool.query(`
      SELECT t.*, c.name as category_name, u.nickname as publisher_name
      FROM tasks t
      LEFT JOIN task_category c ON t.category_id = c.id
      LEFT JOIN users u ON t.user_id = u.id
      ${where}
      ORDER BY t.created_at DESC
      LIMIT ? OFFSET ?
    `, params);

    const [count] = await pool.query(`SELECT COUNT(*) as total FROM tasks t ${where}`, params.slice(0, -2));

    rows.forEach(row => {
      try { row.images = JSON.parse(row.images || '[]'); } catch (e) { row.images = []; }
    });

    res.json({
      code: 0,
      message: '成功',
      data: { total: count[0].total, rows }
    });
  } catch (err) {
    res.json({ code: -1, message: '获取失败' });
  }
});

module.exports = router;