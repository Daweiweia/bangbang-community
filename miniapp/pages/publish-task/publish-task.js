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
    this.getCurrentLocation();
  },
  
  async loadCategories() {
    try {
      const res = await app.request({ url: '/categories' });
      if (res.code === 0 && res.data.length > 0) {
        this.setData({ categories: res.data });
      }
    } catch (err) {
      console.error('加载分类失败', err);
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
      fail: () => {
        console.log('获取定位失败，使用默认位置');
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
    this.setData('formData.title', e.detail.value);
  },
  
  onDescInput(e) {
    this.setData('formData.description', e.detail.value);
  },
  
  onPriceInput(e) {
    this.setData('formData.price', e.detail.value);
  },
  
  onLocationInput(e) {
    this.setData('formData.location', e.detail.value);
  },
  
  chooseLocation() {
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
      }
    });
  },
  
  toggleMap() {
    this.setData({ showMap: !this.data.showMap });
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
  
  setData(key, value) {
    const data = {};
    data[key] = value;
    this.setData(data);
  }
});