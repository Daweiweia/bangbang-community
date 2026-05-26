const app = getApp();

Page({
  data: {
    userInfo: null,
    stats: {
      publishCount: 0,
      acceptCount: 0,
      balance: 0
    },
    unreadCount: 0
  },
  
  onLoad() {
    this.loadProfile();
  },
  
  onShow() {
    const userInfo = app.globalData.userInfo;
    if (userInfo) {
      this.setData({ userInfo });
    }
    this.loadUnreadCount();
  },
  
  async loadProfile() {
    try {
      const res = await app.request({ url: '/users/profile' });
      if (res.code === 0) {
        this.setData({ userInfo: res.data });
        app.globalData.userInfo = res.data;
      }
    } catch (err) {
      console.error('加载失败', err);
    }
  },
  
  async loadUnreadCount() {
    try {
      const res = await app.request({ url: '/notifications/unread-count' });
      if (res.code === 0) {
        this.setData({ unreadCount: res.data.count });
      }
    } catch (err) {
      console.error('加载未读数失败', err);
    }
  },
  
  // 跳转登录页
  onLogin() {
    wx.navigateTo({ url: '/pages/login/login' });
  },
  
  // 跳转发布任务
  goToPublish() {
    wx.navigateTo({ url: '/pages/publish-task/publish-task' });
  },
  
  // 跳转我的任务
  goToMyTasks() {
    wx.switchTab({ url: '/pages/my-tasks/my-tasks' });
  },
  
  // 跳转我的订单
  goToOrders() {
    wx.switchTab({ url: '/pages/my-orders/my-orders' });
  },
  
  // 跳转通知消息
  goToNotifications() {
    wx.navigateTo({ url: '/pages/notifications/notifications' });
  },
  
  // 退出登录
  onLogout() {
    wx.showModal({
      title: '确认退出',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          app.globalData.token = null;
          app.globalData.userInfo = null;
          wx.removeStorageSync('token');
          wx.removeStorageSync('userInfo');
          this.setData({
            userInfo: null,
            stats: { publishCount: 0, acceptCount: 0, balance: 0 },
            unreadCount: 0
          });
          wx.showToast({ title: '已退出', icon: 'success' });
        }
      }
    });
  },


  // 跳转设置
  goToSettings() {
    wx.showToast({ title: '功能开发中', icon: 'none' });
  },
  
  // 跳转帮助与反馈
  goToHelp() {
    wx.showToast({ title: '功能开发中', icon: 'none' });
  },
  
  // 跳转关于我们
  goToAbout() {
    wx.showToast({ title: '功能开发中', icon: 'none' });
  }
});