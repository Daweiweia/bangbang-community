Page({
  data: {
    categories: [],
    tasks: [],
    total: 0,
    searchKeyword: '',
    currentCategory: null,
    loading: false,
    page: 1,
    pageSize: 10,
    hasMore: true
  },
  
  onLoad() {
    this.loadCategories();
    this.loadTasks();
  },
  
  onPullDownRefresh() {
    this.setData({ page: 1, tasks: [] });
    this.loadCategories();
    this.loadTasks();
    wx.stopPullDownRefresh();
  },
  
  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadMoreTasks();
    }
  },
  
  // 加载分类
  async loadCategories() {
    try {
      const res = await getApp().request({ url: '/categories' });
      if (res.code === 0) {
        this.setData({ categories: res.data });
      }
    } catch (err) {
      console.error('加载分类失败', err);
    }
  },
  
  // 加载任务列表
  async loadTasks() {
    this.setData({ loading: true });
    try {
      const params = { page: 1, pageSize: this.data.pageSize };
      if (this.data.currentCategory) {
        params.category_id = this.data.currentCategory;
      }
      if (this.data.searchKeyword) {
        params.keyword = this.data.searchKeyword;
      }
      
      const res = await getApp().request({ url: '/tasks', data: params });
      if (res.code === 0) {
        this.setData({
          tasks: res.data.rows,
          total: res.data.total,
          hasMore: res.data.pageNo < res.data.totalPages
        });
      }
    } catch (err) {
      console.error('加载任务失败', err);
    } finally {
      this.setData({ loading: false });
    }
  },
  
  // 加载更多
  async loadMoreTasks() {
    if (this.data.loading || !this.data.hasMore) return;
    
    this.setData({ loading: true, page: this.data.page + 1 });
    try {
      const params = {
        page: this.data.page,
        pageSize: this.data.pageSize
      };
      if (this.data.currentCategory) params.category_id = this.data.currentCategory;
      if (this.data.searchKeyword) params.keyword = this.data.searchKeyword;
      
      const res = await getApp().request({ url: '/tasks', data: params });
      if (res.code === 0) {
        this.setData({
          tasks: [...this.data.tasks, ...res.data.rows],
          hasMore: res.data.pageNo < res.data.totalPages
        });
      }
    } catch (err) {
      console.error('加载更多失败', err);
    } finally {
      this.setData({ loading: false });
    }
  },
  
  // 搜索
  onSearch(e) {
    this.setData({ searchKeyword: e.detail.value, page: 1 });
    this.loadTasks();
  },
  
  // 选择分类
  onCategoryTap(e) {
    const id = e.currentTarget.dataset.id;
    const current = this.data.currentCategory === id ? null : id;
    this.setData({ currentCategory: current, page: 1 });
    this.loadTasks();
  },
  
  // 跳转到任务详情
  goToTaskDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/task-detail/task-detail?id=' + id });
  },
  
  // 跳转发布任务
  goToPublish() {
    wx.navigateTo({ url: '/pages/publish-task/publish-task' });
  }
});