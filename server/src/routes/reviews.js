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

// 创建评价
router.post('/', auth, async (req, res) => {
  try {
    const { task_id, rating, punctuality, completeness, attitude, content } = req.body;

    if (!task_id || !rating) {
      return res.json({ code: 400, message: '缺少必填参数' });
    }

    // 验证任务状态（必须是已完成）
    const [tasks] = await pool.query('SELECT * FROM tasks WHERE id = ?', [task_id]);
    if (tasks.length === 0) return res.json({ code: 404, message: '任务不存在' });

    const task = tasks[0];
    if (task.status !== 5) {
      return res.json({ code: 400, message: '任务未完成，无法评价' });
    }

    // 判断评价者身份：发布者评价接单者，或接单者评价发布者
    let reviewee_id;
    if (req.user.userId === task.user_id) {
      reviewee_id = task.receiver_id;
    } else if (req.user.userId === task.receiver_id) {
      reviewee_id = task.user_id;
    } else {
      return res.json({ code: 403, message: '无权评价此任务' });
    }

    if (!reviewee_id) return res.json({ code: 400, message: '接单者不存在' });

    // 检查是否已评价（防止重复评价）
    const [existing] = await pool.query(
      'SELECT * FROM reviews WHERE task_id = ? AND reviewer_id = ?',
      [task_id, req.user.userId]
    );
    if (existing.length > 0) {
      return res.json({ code: 400, message: '已评价，不能重复评价' });
    }

    // 插入评价
    const [result] = await pool.query(
      `INSERT INTO reviews (task_id, reviewer_id, reviewee_id, rating, punctuality, completeness, attitude, content)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [task_id, req.user.userId, reviewee_id, rating, punctuality || 5, completeness || 5, attitude || 5, content || '']
    );

    // 检查双方是否都评价了，都评价了才更新信用分
    const [allReviews] = await pool.query(
      'SELECT * FROM reviews WHERE task_id = ?',
      [task_id]
    );

    let credit_change = 0;
    if (allReviews.length === 2) {
      // 双方都评价了，更新被评价者信用分
      // 好评(>=4) +1，中评(3) 不变，差评(<=2) -3
      for (const rev of allReviews) {
        if (rev.rating >= 4) credit_change = 1;
        else if (rev.rating <= 2) credit_change = -3;
        else credit_change = 0;

        await pool.query(
          'UPDATE users SET credit_score = GREATEST(0, LEAST(100, credit_score + ?)) WHERE id = ?',
          [credit_change, rev.reviewee_id]
        );
      }

      // 更新任务评价状态
      await pool.query('UPDATE tasks SET reviewed = 1 WHERE id = ?', [task_id]);
    }

    res.json({ code: 0, message: '评价成功', data: { id: result.insertId } });
  } catch (err) {
    console.error(err);
    res.json({ code: -1, message: '评价失败' });
  }
});

// 获取任务的评价
router.get('/task/:task_id', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT r.*, u.nickname as reviewer_name, u.avatar_url as reviewer_avatar
      FROM reviews r
      LEFT JOIN users u ON r.reviewer_id = u.id
      WHERE r.task_id = ?
      ORDER BY r.created_at DESC
    `, [req.params.task_id]);

    res.json({ code: 0, message: '成功', data: rows });
  } catch (err) {
    res.json({ code: -1, message: '获取失败' });
  }
});

// 获取用户收到的评价列表
router.get('/user/:user_id', async (req, res) => {
  try {
    const { page = 1, pageSize = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(pageSize);

    const [rows] = await pool.query(`
      SELECT r.*, u.nickname as reviewer_name, u.avatar_url as reviewer_avatar,
             t.title as task_title
      FROM reviews r
      LEFT JOIN users u ON r.reviewer_id = u.id
      LEFT JOIN tasks t ON r.task_id = t.id
      WHERE r.reviewee_id = ?
      ORDER BY r.created_at DESC
      LIMIT ? OFFSET ?
    `, [req.params.user_id, parseInt(pageSize), offset]);

    const [[{ total }]] = await pool.query(
      'SELECT COUNT(*) as total FROM reviews WHERE reviewee_id = ?',
      [req.params.user_id]
    );

    // 计算平均分
    const [[{ avg_rating, avg_punctuality, avg_completeness, avg_attitude }]] = await pool.query(`
      SELECT
        AVG(rating) as avg_rating,
        AVG(punctuality) as avg_punctuality,
        AVG(completeness) as avg_completeness,
        AVG(attitude) as avg_attitude
      FROM reviews WHERE reviewee_id = ?
    `, [req.params.user_id]);

    res.json({
      code: 0,
      message: '成功',
      data: {
        total,
        avg_rating: avg_rating ? parseFloat(avg_rating.toFixed(1)) : 0,
        avg_punctuality: avg_punctuality ? parseFloat(avg_punctuality.toFixed(1)) : 0,
        avg_completeness: avg_completeness ? parseFloat(avg_completeness.toFixed(1)) : 0,
        avg_attitude: avg_attitude ? parseFloat(avg_attitude.toFixed(1)) : 0,
        rows
      }
    });
  } catch (err) {
    console.error(err);
    res.json({ code: -1, message: '获取失败' });
  }
});

// 评价统计（自己的）
router.get('/my/stats', auth, async (req, res) => {
  try {
    const [[{ avg_rating }]] = await pool.query(
      'SELECT AVG(rating) as avg_rating FROM reviews WHERE reviewee_id = ?',
      [req.user.userId]
    );
    const [[{ total }]] = await pool.query(
      'SELECT COUNT(*) as total FROM reviews WHERE reviewee_id = ?',
      [req.user.userId]
    );

    res.json({
      code: 0,
      data: {
        total,
        avg_rating: avg_rating ? parseFloat(avg_rating.toFixed(1)) : 0
      }
    });
  } catch (err) {
    res.json({ code: -1, message: '获取失败' });
  }
});

module.exports = router;
