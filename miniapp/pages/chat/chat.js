Page({
  data: {
    userId: null,
    messages: [],
    inputValue: ''
  },
  
  onLoad(options) {
    this.setData({ userId: options.userId });
    this.loadMessages();
  },
  
  async loadMessages() {
    const app = getApp();
    try {
      const res = await app.request({ url: '/messages/' + this.data.userId });
      if (res.code === 0) {
        this.setData({ messages: res.data });
      }
    } catch (err) {
      console.error('加载消息失败', err);
    }
  },
  
  onInput(e) {
    this.setData({ inputValue: e.detail.value });
  },
  
  async onSend() {
    const app = getApp();
    const content = this.data.inputValue.trim();
    if (!content) return;
    
    try {
      await app.request({
        url: '/messages',
        method: 'POST',
        data: { to_user_id: this.data.userId, content }
      });
      this.setData({ inputValue: '' });
      this.loadMessages();
    } catch (err) {
      wx.showToast({ title: '发送失败', icon: 'none' });
    }
  }
});