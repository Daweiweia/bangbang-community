const app = getApp();

Page({
  data: {
    taskId: null,
    taskTitle: '',
    reviewee: {},
    overallRating: 5,
    punctuality: 5,
    completeness: 5,
    attitude: 5,
    content: '',
    submitting: false
  },

  onLoad(options) {
    const { task_id, reviewee_id, task_title } = options;
    this.setData({
      taskId: parseInt(task_id),
      taskTitle: task_title || '任务'
    });
    this.loadReviewee(reviewee_id);
  },

  async loadReviewee(userId) {
    try {
      const res = await app.request({ url: `/users/${userId}` });
      if (res.code === 0) {
        this.setData({ reviewee: res.data });
      }
    } catch (err) {
      console.error('加载用户信息失败', err);
    }
  },

  onOverallTap(e) {
    const rating = e.currentTarget.dataset.index;
    this.setData({ overallRating: rating });
  },

  onPunctualityTap(e) {
    this.setData({ punctuality: e.currentTarget.dataset.index });
  },

  onCompletenessTap(e) {
    this.setData({ completeness: e.currentTarget.dataset.index });
  },

  onAttitudeTap(e) {
    this.setData({ attitude: e.currentTarget.dataset.index });
  },

  onCommentInput(e) {
    this.setData({ content: e.detail.value });
  },

  get overallText() {
    const map = { 1: '很差', 2: '较差', 3: '一般', 4: '满意', 5: '非常满意' };
    return map[this.data.overallRating] || '';
  },

  async onSubmit() {
    if (this.data.submitting) return;
    if (this.data.overallRating === 0) {
      wx.showToast({ title: '请选择综合评分', icon: 'none' });
      return;
    }

    this.setData({ submitting: true });

    try {
      const res = await app.request({
        url: '/reviews',
        method: 'POST',
        data: {
          task_id: this.data.taskId,
          rating: this.data.overallRating,
          punctuality: this.data.punctuality,
          completeness: this.data.completeness,
          attitude: this.data.attitude,
          content: this.data.content
        }
      });

      if (res.code === 0) {
        wx.showToast({ title: '评价成功', icon: 'success' });
        // 通知上一页刷新
        const pages = getCurrentPages();
        const prevPage = pages[pages.length - 2];
        if (prevPage && prevPage.onReviewSubmitted) {
          prevPage.onReviewSubmitted();
        }
        setTimeout(() => {
          wx.navigateBack();
        }, 1000);
      } else {
        wx.showToast({ title: res.message || '评价失败', icon: 'none' });
      }
    } catch (err) {
      console.error('提交评价失败', err);
      wx.showToast({ title: '提交失败', icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  }
});
