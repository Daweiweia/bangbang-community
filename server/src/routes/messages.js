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

// 获取对话列表
router.get('/conversations', auth, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        CASE WHEN from_user_id = ? THEN to_user_id ELSE from_user_id END as user_id,
        content,
        created_at,
        is_read
      FROM messages
      WHERE from_user_id = ? OR to_user_id = ?
      ORDER BY created_at DESC
    `, [req.user.userId, req.user.userId, req.user.userId]);

    // 获取每个对话对方的用户信息
    const userIds = [...new Set(rows.map(r => r.user_id))];
    if (userIds.length > 0) {
      const [users] = await pool.query(`SELECT id, nickname, avatar_url FROM users WHERE id IN (${userIds.join(',')})`);
      const userMap = {};
      users.forEach(u => { userMap[u.id] = u; });

      rows.forEach(r => {
        r.user = userMap[r.user_id] || {};
      });
    }

    res.json({ code: 0, message: '成功', data: rows });
  } catch (err) {
    res.json({ code: -1, message: '获取失败' });
  }
});

// 获取与某用户的聊天记录
router.get('/:userId', auth, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT * FROM messages
      WHERE (from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?)
      ORDER BY created_at ASC
    `, [req.user.userId, req.params.userId, req.params.userId, req.user.userId]);

    // 标记已读
    await pool.query('UPDATE messages SET is_read = 1 WHERE to_user_id = ? AND from_user_id = ?', [req.user.userId, req.params.userId]);

    res.json({ code: 0, message: '成功', data: rows });
  } catch (err) {
    res.json({ code: -1, message: '获取失败' });
  }
});

// 发送消息
router.post('/', auth, async (req, res) => {
  try {
    const { to_user_id, content } = req.body;
    if (!to_user_id || !content) return res.json({ code: 400, message: '参数不全' });

    const [result] = await pool.query(
      'INSERT INTO messages (from_user_id, to_user_id, content) VALUES (?, ?, ?)',
      [req.user.userId, to_user_id, content]
    );

    res.json({ code: 0, message: '发送成功', data: { id: result.insertId } });
  } catch (err) {
    res.json({ code: -1, message: '发送失败' });
  }
});

module.exports = router;