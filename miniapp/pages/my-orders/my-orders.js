Page({
  data: {
    orders: [],
    loading: false
  },
  
  onLoad() {
    this.loadOrders();
  },
  
  onShow() {
    this.loadOrders();
  },
  
  async loadOrders() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const res = await app.request({ url: '/orders' });
      if (res.code === 0) {
        this.setData({ orders: res.data.rows || [] });
      } else {
        this.setData({ orders: [] });
      }
    } catch (err) {
      console.error('加载订单失败', err);
      this.setData({ orders: [] });
    } finally {
      this.setData({ loading: false });
    }
  },
  
  goToDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/task-detail/task-detail?id=' + id });
  }
});