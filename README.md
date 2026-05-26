# 社区互助接单平台

微信小程序 + Node.js 后端

## 项目结构

```
微信小程序/
├── server/                 # 后端服务
│   ├── src/
│   │   ├── config/        # 数据库配置
│   │   ├── routes/         # API路由
│   │   │   ├── users.js           # 用户相关
│   │   │   ├── tasks.js           # 任务相关
│   │   │   ├── orders.js          # 订单相关
│   │   │   ├── categories.js      # 分类
│   │   │   ├── messages.js        # 私信
│   │   │   └── notifications.js   # 通知
│   │   └── index.js        # 入口文件
│   ├── package.json
│   └── .env
│
└── miniapp/                # 微信小程序前端
    ├── src/
    │   ├── app.js          # 全局配置
    │   ├── app.json        # 页面配置
    │   ├── pages/
    │   │   ├── index/              # 首页（任务大厅）
    │   │   ├── task-detail/        # 任务详情
    │   │   ├── publish-task/       # 发布任务
    │   │   ├── my-tasks/           # 我的任务
    │   │   ├── my-orders/          # 订单管理
    │   │   ├── profile/            # 个人中心
    │   │   └── chat/               # 聊天
    │   └── assets/
    └── package.json

## 数据库

MySQL: community_helper

### 表结构
- users          # 用户表
- task_category  # 任务分类
- tasks          # 任务表
- orders         # 订单表
- reviews        # 评价表
- messages       # 私信表
- notifications  # 通知表

## 快速开始

### 1. 启动后端
```bash
cd server
npm install
npm start
```

### 2. 配置并启动小程序
- 使用微信开发者工具导入 miniapp 目录
- 修改 app.js 中的 baseUrl 为实际后端地址

## API 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/users/login | 微信登录 |
| GET  | /api/users/profile | 获取用户信息 |
| GET  | /api/categories | 获取分类列表 |
| GET  | /api/tasks | 获取任务列表 |
| POST | /api/tasks | 发布任务 |
| GET  | /api/tasks/:id | 任务详情 |
| POST | /api/tasks/:id/accept | 接单 |
| GET  | /api/orders | 订单列表 |
| POST | /api/orders/:id/review | 评价 |
| GET  | /api/notifications | 通知列表 |

## 功能清单

- [x] 用户注册登录
- [x] 任务发布
- [x] 任务大厅
- [x] 接单抢单
- [x] 订单管理
- [x] 评价系统
- [ ] 支付系统
- [ ] 地图定位
- [ ] 后台管理

---

创建时间: 2026-05-22