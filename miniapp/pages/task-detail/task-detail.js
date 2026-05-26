Page({
  data: {
    taskId: null,
    task: null,
    loading: true,
    showMap: false,
    latitude: 39.908823,
    longitude: 116.397470,
    scale: 16,
    markers: [],
    hasLocation: false
  },
  
  onLoad(options) {
    this.setData({ taskId: options.id });
    this.loadTaskDetail();
  },
  
  async loadTaskDetail() {
    this.setData({ loading: true });
    try {
      const res = await getApp().request({ url: '/tasks/' + this.data.taskId });
      if (res.code === 0) {
        const task = res.data;
        this.setData({ task });
        
        // 如果有位置信息，设置地图
        if (task.latitude && task.longitude) {
          this.setData({
            latitude: parseFloat(task.latitude),
            longitude: parseFloat(task.longitude),
            hasLocation: true,
            markers: [{
              id: 1,
              latitude: parseFloat(task.latitude),
              longitude: parseFloat(task.longitude),
              width: 40,
              height: 40,
              title: task.location || '任务地点'
            }]
          });
        }
      } else {
        wx.showToast({ title: res.message, icon: 'none' });
      }
    } catch (err) {
      console.error('加载任务详情失败', err);
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  },
  
  // 接单
  async onAccept() {
    const app = getApp();
    if (!app.globalData.token) {
      wx.showModal({
        title: '提示',
        content: '请先登录',
        success(res) {
          // 跳转登录
        }
      });
      return;
    }
    
    wx.showModal({
      title: '确认接单',
      content: '确定要接下这个任务吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            const result = await app.request({
              url: '/tasks/' + this.data.taskId + '/accept',
              method: 'POST'
            });
            if (result.code === 0) {
              wx.showToast({ title: '接单成功', icon: 'success' });
              this.loadTaskDetail();
            } else {
              wx.showToast({ title: result.message, icon: 'none' });
            }
          } catch (err) {
            wx.showToast({ title: '接单失败', icon: 'none' });
          }
        }
      }
    });
  },
  
  // 聊天
  onChat() {
    const userId = this.data.task.user_id;
    wx.navigateTo({ url: '/pages/chat/chat?userId=' + userId });
  },
  
  // 切换地图显示
  toggleMap() {
    this.setData({ showMap: !this.data.showMap });
  },
  
  // 导航到位置
  openLocation() {
    if (this.data.hasLocation) {
      wx.openLocation({
        latitude: this.data.latitude,
        longitude: this.data.longitude,
        name: this.data.task.location || '任务地点',
        address: this.data.task.location || '',
        scale: 16
      });
    } else {
      wx.showToast({ title: '暂无位置信息', icon: 'none' });
    }
  },
  
  // 复制地址
  copyAddress() {
    if (this.data.task.location) {
      wx.setClipboardData({
        data: this.data.task.location,
        success: () => {
          wx.showToast({ title: '地址已复制', icon: 'success' });
        }
      });
    }
  }
});