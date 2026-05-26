const app = getApp();

Page({
  data: {
    categories: [],
    formData: {
      category_id: '',
      title: '',
      description: '',
      price: '',
      location: '',
      latitude: 0,
      longitude: 0
    },
    images: [],
    selectedCategoryName: '',
    loading: false,
    region: ['北京市', '北京市', '朝阳区'],
    latitude: 39.908823,
    longitude: 116.397470,
    scale: 16,
    markers: [],
    showMap: false
  },
  
  onLoad() {
    this.loadCategories();
    // 兜底：500ms 后若仍为空则重试一次
    setTimeout(() => {
      if (this.data.categories.length === 0) {
        console.warn('[分类] 超时为空，重试...');
        this.loadCategories();
      }
    }, 500);
    this.getCurrentLocation();
  },
  
  async loadCategories() {
    try {
      const res = await app.request({ url: '/categories' });
      console.log('[分类] API返回:', res);
      if (res.code === 0 && Array.isArray(res.data) && res.data.length > 0) {
        this.setData({ categories: res.data });
        console.log('[分类] 加载成功:', res.data.length, '条');
      } else {
        console.warn('[分类] 数据为空或格式异常:', res);
      }
    } catch (err) {
      console.error('[分类] 加载失败', err);
    }
  },
  
  getCurrentLocation() {
    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        this.setData({
          latitude: res.latitude,
          longitude: res.longitude,
          region: []
        });
      },
      fail: (err) => {
        console.warn('获取定位失败，使用默认位置', err);
      }
    });
  },
  
  onCategoryChange(e) {
    const id = this.data.categories[e.detail.value].id;
    const name = this.data.categories[e.detail.value].name;
    this.setData({
      'formData.category_id': id,
      selectedCategoryName: name
    });
  },
  
  onTitleInput(e) {
    this.updateField('formData.title', e.detail.value);
  },
  
  onDescInput(e) {
    this.updateField('formData.description', e.detail.value);
  },
  
  onPriceInput(e) {
    this.updateField('formData.price', e.detail.value);
  },
  
  onLocationInput(e) {
    this.updateField('formData.location', e.detail.value);
  },
  
  chooseLocation() {
    // 先检查定位权限
    wx.getSetting({
      success: (res) => {
        if (!res.authSetting['scope.userLocation']) {
          // 未授权，发起授权申请
          wx.authorize({
            scope: 'scope.userLocation',
            success: () => {
              this._doChooseLocation();
            },
            fail: () => {
              // 用户拒绝，引导去设置页开启
              wx.showModal({
                title: '需要位置权限',
                content: '请在设置中开启位置权限，以便选择任务位置',
                confirmText: '去设置',
                success: (modal) => {
                  if (modal.confirm) {
                    wx.openSetting();
                  }
                }
              });
            }
          });
        } else {
          this._doChooseLocation();
        }
      },
      fail: () => {
        this._doChooseLocation();
      }
    });
  },

  _doChooseLocation() {
    wx.chooseLocation({
      success: (res) => {
        this.setData({
          'formData.location': res.name || res.address,
          'formData.latitude': res.latitude,
          'formData.longitude': res.longitude,
          latitude: res.latitude,
          longitude: res.longitude,
          showMap: true,
          markers: [{
            id: 1,
            latitude: res.latitude,
            longitude: res.longitude,
            width: 30,
            height: 30,
            title: res.name || '任务地点'
          }]
        });
      },
      fail: (err) => {
        console.error('选择位置失败', err);
        wx.showToast({ title: '请在开发工具顶部开启位置模拟', icon: 'none', duration: 3000 });
      }
    });
  },
  
  toggleMap() {
    this.setData({ showMap: !this.data.showMap });
  },

  onMapTap() {
    // 点击地图打开原生位置选择器
    this.chooseLocation();
  },
  
  chooseImage() {
    wx.chooseImage({
      count: 9 - this.data.images.length,
      success: (res) => {
        this.setData({
          images: [...this.data.images, ...res.tempFilePaths]
        });
      }
    });
  },
  
  removeImage(e) {
    const index = e.currentTarget.dataset.index;
    const images = this.data.images;
    images.splice(index, 1);
    this.setData({ images });
  },
  
  async submit() {
    // 先检查登录
    if (!app.globalData.token) {
      wx.showModal({
        title: '请先登录',
        content: '登录后才能发布任务，是否去登录？',
        confirmText: '去登录',
        success: (res) => {
          if (res.confirm) {
            wx.navigateTo({ url: '/pages/login/login' });
          }
        }
      });
      return;
    }

    const { category_id, title, description, price, location } = this.data.formData;
    
    if (!category_id || !title || !price) {
      wx.showToast({ title: '请填写必填项', icon: 'none' });
      return;
    }
    
    if (parseFloat(price) < 0.01) {
      wx.showToast({ title: '价格不能低于0.01', icon: 'none' });
      return;
    }
    
    this.setData({ loading: true });
    
    try {
      const imagesJson = JSON.stringify(this.data.images);
      
      const res = await app.request({
        url: '/tasks',
        method: 'POST',
        data: {
          category_id,
          title,
          description,
          price: parseFloat(price),
          location,
          images: imagesJson,
          latitude: this.data.formData.latitude || 0,
          longitude: this.data.formData.longitude || 0
        }
      });
      
      if (res.code === 0) {
        wx.showToast({ title: '发布成功', icon: 'success' });
        setTimeout(() => {
          wx.navigateBack();
        }, 1500);
      } else {
        wx.showToast({ title: res.message, icon: 'none' });
      }
    } catch (err) {
      wx.showToast({ title: '发布失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  },
  
  updateField(key, value) {
    const data = {};
    data[key] = value;
    this.setData(data);
  }
});