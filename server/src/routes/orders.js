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

// 获取订单列表
router.get('/', auth, async (req, res) => {
  try {
    const { status, role, page = 1, pageSize = 20 } = req.query;
    let where = 'WHERE (o.publisher_id = ? OR o.receiver_id = ?)';
    let params = [req.user.userId, req.user.userId];

    if (status) {
      where += ' AND o.status = ?';
      params.push(status);
    }

    if (role === 'publisher') {
      where = where.replace('OR o.receiver_id = ?', '');
      params.pop();
    } else if (role === 'receiver') {
      where = where.replace('(o.publisher_id = ? OR o.receiver_id = ?)', 'o.receiver_id = ?');
      params = [req.user.userId];
      if (status) {
        params.unshift(req.user.userId);
      }
    }

    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    params.push(parseInt(pageSize), offset);

    const [rows] = await pool.query(`
      SELECT o.*, t.title as task_title, t.description as task_description,
             u1.nickname as publisher_name, u2.nickname as receiver_name
      FROM orders o
      LEFT JOIN tasks t ON o.task_id = t.id
      LEFT JOIN users u1 ON o.publisher_id = u1.id
      LEFT JOIN users u2 ON o.receiver_id = u2.id
      ${where}
      ORDER BY o.created_at DESC
      LIMIT ? OFFSET ?
    `, params);

    const [count] = await pool.query(`SELECT COUNT(*) as total FROM orders o ${where}`, params.slice(0, -2));

    res.json({ code: 0, message: '成功', data: { total: count[0].total, rows } });
  } catch (err) {
    console.error(err);
    res.json({ code: -1, message: '获取失败' });
  }
});

// 获取订单详情
router.get('/:id', auth, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT o.*, t.title as task_title, t.description as task_description, t.location, t.images as task_images,
             u1.nickname as publisher_name, u1.phone as publisher_phone, u1.avatar_url as publisher_avatar,
             u2.nickname as receiver_name, u2.phone as receiver_phone, u2.avatar_url as receiver_avatar,
             r.punctuality, r.completeness, r.attitude, r.professionalism, r.content as review_content
      FROM orders o
      LEFT JOIN tasks t ON o.task_id = t.id
      LEFT JOIN users u1 ON o.publisher_id = u1.id
      LEFT JOIN users u2 ON o.receiver_id = u2.id
      LEFT JOIN reviews r ON r.order_id = o.id
      WHERE o.id = ?
    `, [req.params.id]);

    if (rows.length === 0) return res.json({ code: 404, message: '订单不存在' });

    const order = rows[0];
    if (order.publisher_id !== req.user.userId && order.receiver_id !== req.user.userId) {
      return res.json({ code: 403, message: '无权查看' });
    }

    try { order.task_images = JSON.parse(order.task_images || '[]'); } catch (e) { order.task_images = []; }

    res.json({ code: 0, message: '成功', data: order });
  } catch (err) {
    res.json({ code: -1, message: '获取失败' });
  }
});

// 评价订单
router.post('/:id/review', auth, async (req, res) => {
  try {
    const { punctuality, completeness, attitude, professionalism, content } = req.body;
    const [orders] = await pool.query('SELECT * FROM orders WHERE id = ?', [req.params.id]);

    if (orders.length === 0) return res.json({ code: 404, message: '订单不存在' });

    const order = orders[0];
    const isPublisher = order.publisher_id === req.user.userId;
    const revieweeId = isPublisher ? order.receiver_id : order.publisher_id;

    if (order.status !== 3) return res.json({ code: 400, message: '订单未完成' });

    // 检查是否已评价
    const [existing] = await pool.query('SELECT * FROM reviews WHERE order_id = ?', [req.params.id]);
    if (existing.length > 0) return res.json({ code: 400, message: '已评价' });

    await pool.query(
      'INSERT INTO reviews (order_id, reviewer_id, reviewee_id, punctuality, completeness, attitude, professionalism, content) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [req.params.id, req.user.userId, revieweeId, punctuality || 5, completeness || 5, attitude || 5, professionalism || 5, content || '']
    );

    // 更新被评价者信用分
    const avgScore = ((punctuality || 5) + (completeness || 5) + (attitude || 5) + (professionalism || 5)) / 4;
    const creditChange = avgScore >= 4 ? 1 : avgScore < 3 ? -3 : 0;
    if (creditChange !== 0) {
      await pool.query('UPDATE users SET credit_score = GREATEST(0, credit_score + ?) WHERE id = ?', [creditChange, revieweeId]);
    }

    res.json({ code: 0, message: '评价成功' });
  } catch (err) {
    res.json({ code: -1, message: '评价失败' });
  }
});

module.exports = router;