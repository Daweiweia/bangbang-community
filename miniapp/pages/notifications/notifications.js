const app = getApp();

Page({
  data: {
    notifications: [],
    total: 0,
    page: 1,
    pageSize: 20,
    hasMore: true,
    loading: false
  },

  onLoad() {
    this.loadNotifications(true);
  },

  onPullDownRefresh() {
    this.loadNotifications(true);
    wx.stopPullDownRefresh();
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadNotifications(false);
    }
  },

  async loadNotifications(refresh = false) {
    if (this.data.loading) return;
    if (refresh) {
      this.setData({ page: 1, hasMore: true });
    }

    this.setData({ loading: true });

    try {
      const page = refresh ? 1 : this.data.page;
      const res = await app.request({
        url: '/notifications',
        data: { page, pageSize: this.data.pageSize }
      });

      if (res.code === 0) {
        const newList = refresh ? res.data.rows : [...this.data.notifications, ...res.data.rows];
        this.setData({
          notifications: newList,
          total: res.data.total,
          hasMore: newList.length < res.data.total,
          page: page + 1
        });
      }
    } catch (err) {
      console.error('加载通知失败', err);
    } finally {
      this.setData({ loading: false });
    }
  },

  async onNotifyTap(e) {
    const { id, type, relatedId } = e.currentTarget.dataset;

    // 标记已读
    const notification = this.data.notifications.find(n => n.id === id);
    if (notification && !notification.is_read) {
      await app.request({ url: `/notifications/${id}/read`, method: 'PUT' });
      notification.is_read = true;
      this.setData({ notifications: this.data.notifications });
    }

    // 根据类型跳转
    if (relatedId) {
      if (type === 'task_accepted' || type === 'task_completed' || type === 'task_reviewed') {
        wx.navigateTo({ url: `/pages/task-detail/task-detail?id=${relatedId}` });
      } else if (type === 'new_message') {
        wx.navigateTo({ url: `/pages/chat/chat?userId=${relatedId}` });
      }
    }
  },

  async onMarkAllRead() {
    try {
      await app.request({ url: '/notifications/read-all', method: 'PUT' });
      const notifications = this.data.notifications.map(n => ({ ...n, is_read: true }));
      this.setData({ notifications, total: 0 });
      wx.showToast({ title: '已全部已读', icon: 'success' });
    } catch (err) {
      wx.showToast({ title: '操作失败', icon: 'none' });
    }
  }
});
