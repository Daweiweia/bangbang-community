const app = getApp();

Page({
  data: {
    loading: false
  },

  onLoad() {
    // 检查是否已登录，已登录则跳转首页
    const token = wx.getStorageSync('token');
    if (token) {
      wx.switchTab({ url: '/pages/index/index' });
    }
  },

  async onLogin() {
    if (this.data.loading) return;

    this.setData({ loading: true });

    try {
      // 1. 微信登录，获取 code
      const loginRes = await new Promise((resolve, reject) => {
        wx.login({
          success: res => resolve(res),
          fail: err => reject(err)
        });
      });

      if (!loginRes.code) {
        throw new Error('获取登录凭证失败');
      }

      // 2. 获取微信用户信息（头像昵称）
      const userProfileRes = await new Promise((resolve) => {
        wx.getUserProfile({
          desc: '用于完善个人资料',
          success: res => resolve(res),
          fail: () => resolve(null)  // 用户拒绝也继续
        });
      });

      const nickname = userProfileRes?.userInfo?.nickName || '';
      const avatar_url = userProfileRes?.userInfo?.avatarUrl || '';

      // 3. 发请求登录
      const res = await app.request({
        url: '/users/login',
        method: 'POST',
        data: {
          code: loginRes.code,
          nickname,
          avatar_url
        }
      });

      if (res.code === 0) {
        // 4. 存储登录态
        app.globalData.token = res.data.token;
        app.globalData.userInfo = res.data.user;
        wx.setStorageSync('token', res.data.token);
        wx.setStorageSync('userInfo', res.data.user);

        wx.showToast({ title: '登录成功', icon: 'success' });

        // 5. 跳转首页
        setTimeout(() => {
          wx.switchTab({ url: '/pages/index/index' });
        }, 1000);
      } else {
        wx.showToast({ title: res.message || '登录失败', icon: 'none' });
      }
    } catch (err) {
      console.error('登录失败', err);
      wx.showToast({ title: '登录失败，请重试', icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  },

  showAgreement() {
    wx.showModal({
      title: '用户协议',
      content: '帮帮社区用户协议内容...（请在此填写完整协议文本）',
      showCancel: false
    });
  },

  showPrivacy() {
    wx.showModal({
      title: '隐私政策',
      content: '帮帮社区隐私政策内容...（请在此填写完整隐私政策文本）',
      showCancel: false
    });
  }
});
