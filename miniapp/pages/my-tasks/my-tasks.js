Page({
  data: {
    activeTab: 'published',
    publishedTasks: [],
    acceptedTasks: [],
    loading: false
  },
  
  onLoad() {
    this.loadTasks();
  },
  
  onShow() {
    this.loadTasks();
  },
  
  onTabTap(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });
  },
  
  async loadTasks() {
    this.setData({ loading: true });
    const app = getApp();
    
    try {
      if (this.data.activeTab === 'published') {
        const res = await app.request({ url: '/tasks/my/published' });
        if (res.code === 0) {
          this.setData({ publishedTasks: res.data.rows });
        }
      } else {
        const res = await app.request({ url: '/tasks/my/accepted' });
        if (res.code === 0) {
          this.setData({ acceptedTasks: res.data.rows });
        }
      }
    } catch (err) {
      console.error('加载任务失败', err);
    } finally {
      this.setData({ loading: false });
    }
  },
  
  goToDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/task-detail/task-detail?id=' + id });
  },
  
  // 确认完成
  async onConfirm(e) {
    const id = e.currentTarget.dataset.id;
    const app = getApp();
    
    wx.showModal({
      title: '确认',
      content: '确认任务已完成？',
      success: async (res) => {
        if (res.confirm) {
          try {
            const result = await app.request({
              url: '/tasks/' + id + '/confirm',
              method: 'POST'
            });
            if (result.code === 0) {
              wx.showToast({ title: '已确认', icon: 'success' });
              this.loadTasks();
            }
          } catch (err) {
            wx.showToast({ title: '操作失败', icon: 'none' });
          }
        }
      }
    });
  },
  
  // 取消任务
  async onCancel(e) {
    const id = e.currentTarget.dataset.id;
    const app = getApp();
    
    wx.showModal({
      title: '取消',
      content: '确定取消该任务？',
      success: async (res) => {
        if (res.confirm) {
          try {
            const result = await app.request({
              url: '/tasks/' + id + '/cancel',
              method: 'POST'
            });
            if (result.code === 0) {
              wx.showToast({ title: '已取消', icon: 'success' });
              this.loadTasks();
            }
          } catch (err) {
            wx.showToast({ title: '操作失败', icon: 'none' });
          }
        }
      }
    });
  }
});