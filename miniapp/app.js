// 小程序全局配置
App({
  globalData: {
    userInfo: null,
    token: null,
    baseUrl: 'http://localhost:3000/api'
  },
  
  onLaunch() {
    // 检查登录状态
    const token = wx.getStorageSync('token');
    const userInfo = wx.getStorageSync('userInfo');
    if (token) {
      this.globalData.token = token;
      this.globalData.userInfo = userInfo;
    }
  },
  
  // 封装请求方法
  request(options) {
    return new Promise((resolve, reject) => {
      const app = this;
      const header = {
        'Content-Type': 'application/json'
      };
      
      if (app.globalData.token) {
        header['Authorization'] = 'Bearer ' + app.globalData.token;
      }
      
      wx.request({
        url: app.globalData.baseUrl + options.url,
        method: options.method || 'GET',
        data: options.data || {},
        header,
        success(res) {
  
          if (res.statusCode === 200) {
            resolve(res.data);
          } else {
            reject(res);
          }
        },
        fail(err) {
          reject(err);
        }
      });
    });
  },
  
  // 登录
  login() {
    return new Promise((resolve, reject) => {
      wx.login({
        success(res) {
          if (res.code) {
            resolve(res.code);
          } else {
            reject(new Error('获取code失败'));
          }
        }
      });
    });
  }
});