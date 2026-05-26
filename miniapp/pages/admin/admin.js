const app = getApp();

const statusMap = {
  1: '待接单', 2: '已接单', 3: '进行中', 4: '待确认', 5: '已完成', 6: '已下架'
};
const orderStatusMap = {
  1: '进行中', 2: '待开始', 3: '已完成', 4: '已取消', 5: '已退款'
};

Page({
  data: {
    currentTab: 'users',
    stats: {},
    list: [],
    page: 1,
    pageSize: 20,
    hasMore: true,
    loading: false,
    keyword: '',
    statusMap,
    orderStatusMap
  },

  onLoad() {
    this.loadStats();
    this.loadList();
  },

  async loadStats() {
    try {
      const res = await app.request({ url: '/admin/stats' });
      if (res.code === 0) this.setData({ stats: res.data });
    } catch (err) {
      console.error('加载统计失败', err);
    }
  },

  async loadList(refresh = true) {
    if (this.data.loading) return;
    if (refresh) this.setData({ page: 1, hasMore: true, list: [] });

    this.setData({ loading: true });
    const tab = this.data.currentTab;
    const endpoint = tab === 'users' ? '/admin/users' : tab === 'tasks' ? '/admin/tasks' : '/admin/orders';
    const params = { page: this.data.page, pageSize: this.data.pageSize };
    if (this.data.keyword && tab !== 'orders') params.keyword = this.data.keyword;

    try {
      const res = await app.request({ url: endpoint, data: params });
      if (res.code === 0) {
        const newList = refresh ? res.data.rows : [...this.data.list, ...res.data.rows];
        this.setData({
          list: newList,
          hasMore: newList.length < res.data.total,
          page: this.data.page + 1
        });
      }
    } catch (err) {
      console.error('加载列表失败', err);
    } finally {
      this.setData({ loading: false });
    }
  },

  onTabChange(e) {
    const tab = e.currentTarget.dataset.tab;
    if (tab === this.data.currentTab) return;
    this.setData({ currentTab: tab, page: 1, list: [], hasMore: true });
    this.loadList();
  },

  onSearchInput(e) {
    this.setData({ keyword: e.detail.value });
  },

  onSearch() {
    this.setData({ page: 1, list: [], hasMore: true });
    this.loadList();
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) this.loadList(false);
  },

  async onToggleUserStatus(e) {
    const { id, status } = e.currentTarget.dataset;
    const action = status === '0' ? '禁用' : '启用';
    const confirm = await new Promise(resolve => {
      wx.showModal({
        title: '确认操作',
        content: `确定要${action}该用户吗？`,
        success: r => resolve(r.confirm)
      });
    });
    if (!confirm) return;

    try {
      const res = await app.request({
        url: `/admin/users/${id}/status`,
        method: 'PUT',
        data: { status: parseInt(status) }
      });
      if (res.code === 0) {
        const list = this.data.list.map(item =>
          item.id === id ? { ...item, status: parseInt(status) } : item
        );
        this.setData({ list });
        wx.showToast({ title: `${action}成功`, icon: 'success' });
      } else {
        wx.showToast({ title: res.message || '操作失败', icon: 'none' });
      }
    } catch (err) {
      wx.showToast({ title: '操作失败', icon: 'none' });
    }
  },

  async onToggleTaskStatus(e) {
    const { id, status } = e.currentTarget.dataset;
    const confirm = await new Promise(resolve => {
      wx.showModal({
        title: '确认下架',
        content: '确定要下架该任务吗？',
        success: r => resolve(r.confirm)
      });
    });
    if (!confirm) return;

    try {
      const res = await app.request({
        url: `/admin/tasks/${id}/status`,
        method: 'PUT',
        data: { status: parseInt(status) }
      });
      if (res.code === 0) {
        this.loadStats();
        this.setData({ page: 1, list: [], hasMore: true });
        this.loadList();
        wx.showToast({ title: '下架成功', icon: 'success' });
      } else {
        wx.showToast({ title: res.message || '操作失败', icon: 'none' });
      }
    } catch (err) {
      wx.showToast({ title: '操作失败', icon: 'none' });
    }
  }
});
