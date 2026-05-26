const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const https = require('https');
const pool = require('../config/db');

// 调微信接口获取 openid（Promise封装）
function getWechatOpenid(code) {
  return new Promise((resolve, reject) => {
    const appid = process.env.WECHAT_APPID;
    const secret = process.env.WECHAT_SECRET;
    const url = `https://api.weixin.qq.com/sns/jscode2session?appid=${appid}&secret=${secret}&js_code=${code}&grant_type=authorization_code`;

    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.openid) {
            resolve(parsed.openid);
          } else {
            reject(new Error(parsed.errmsg || '微信接口返回错误'));
          }
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

// 微信登录
router.post('/login', async (req, res) => {
  try {
    const { code, nickname, avatar_url } = req.body;

    if (!code) {
      return res.json({ code: 400, message: 'code不能为空' });
    }

    let openid;
    const appid = process.env.WECHAT_APPID;
    const secret = process.env.WECHAT_SECRET;

    if (appid && secret && appid !== 'your_appid_here') {
      // 真实微信登录
      openid = await getWechatOpenid(code);
    } else {
      // 开发阶段用 code 模拟（上线前必须替换为真实微信接口）
      console.warn('[登录] 未配置微信 AppID，使用模拟 openid（开发模式）');
      openid = 'mock_openid_' + code;
    }

    // 查找或创建用户
    let [rows] = await pool.query('SELECT * FROM users WHERE openid = ?', [openid]);

    let user;
    if (rows.length === 0) {
      // 创建新用户
      const [result] = await pool.query(
        'INSERT INTO users (openid, nickname, avatar_url) VALUES (?, ?, ?)',
        [openid, nickname || '新用户', avatar_url || '']
      );
      [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
    } else if (nickname && avatar_url && !rows[0].nickname) {
      // 已存在用户但没昵称，更新昵称头像
      await pool.query(
        'UPDATE users SET nickname = ?, avatar_url = ? WHERE id = ?',
        [nickname, avatar_url, rows[0].id]
      );
      rows[0].nickname = nickname;
      rows[0].avatar_url = avatar_url;
    }

    user = rows[0];

    // 生成token
    const token = jwt.sign(
      { userId: user.id, openid: user.openid },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.json({
      code: 0,
      message: '登录成功',
      data: {
        token,
        user: {
          id: user.id,
          nickname: user.nickname,
          avatar_url: user.avatar_url,
          phone: user.phone,
          credit_score: user.credit_score,
          balance: user.balance
        }
      }
    });
  } catch (err) {
    console.error(err);
    res.json({ code: -1, message: '登录失败' });
  }
});

// 获取用户信息
router.get('/profile', async (req, res) => {
  try {
    const auth = req.headers.authorization;
    if (!auth) return res.json({ code: 401, message: '未登录' });

    const token = auth.replace('Bearer ', '');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const [rows] = await pool.query('SELECT id, openid, nickname, avatar_url, phone, real_name, credit_score, balance, status, created_at FROM users WHERE id = ?', [decoded.userId]);
    
    if (rows.length === 0) {
      return res.json({ code: 404, message: '用户不存在' });
    }

    res.json({ code: 0, message: '成功', data: rows[0] });
  } catch (err) {
    console.error(err);
    res.json({ code: -1, message: '获取失败' });
  }
});

// 更新用户信息
router.put('/profile', async (req, res) => {
  try {
    const auth = req.headers.authorization;
    if (!auth) return res.json({ code: 401, message: '未登录' });

    const token = auth.replace('Bearer ', '');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const { nickname, avatar_url, phone, real_name, id_card } = req.body;
    
    await pool.query(
      'UPDATE users SET nickname = COALESCE(?, nickname), avatar_url = COALESCE(?, avatar_url), phone = COALESCE(?, phone), real_name = COALESCE(?, real_name), id_card = COALESCE(?, id_card) WHERE id = ?',
      [nickname, avatar_url, phone, real_name, id_card, decoded.userId]
    );

    res.json({ code: 0, message: '更新成功' });
  } catch (err) {
    console.error(err);
    res.json({ code: -1, message: '更新失败' });
  }
});

// 获取其他用户信息
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, nickname, avatar_url, credit_score, created_at FROM users WHERE id = ? AND status = 1',
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.json({ code: 404, message: '用户不存在' });
    }

    // 获取用户发布的任务数
    const [taskCount] = await pool.query('SELECT COUNT(*) as count FROM tasks WHERE user_id = ?', [req.params.id]);
    // 获取接单数
    const [acceptCount] = await pool.query('SELECT COUNT(*) as count FROM tasks WHERE receiver_id = ? AND status >= 3', [req.params.id]);

    res.json({
      code: 0,
      message: '成功',
      data: {
        ...rows[0],
        task_count: taskCount[0].count,
        accept_count: acceptCount[0].count
      }
    });
  } catch (err) {
    console.error(err);
    res.json({ code: -1, message: '获取失败' });
  }
});

module.exports = router;