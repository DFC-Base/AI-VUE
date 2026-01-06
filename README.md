# AI Chat Assistant 前端

这是一个基于 Vue 3 + Vite 的简单 AI 聊天前端模板，使用 Pinia 管理状态，Axios 负责与后端通信。

快速开始：

1. 安装依赖

```bash
npm install
```

2. 启动开发服务器

```bash
npm run dev
```

说明：
- 前端会向 `/api/chat` 发送 POST 请求，参数为 `{ message, history }`，请在后端实现该接口返回 `{ reply: '...' }`。
- 如果没有后端，前端会启用本地回退，返回一个简单的 echo 响应供测试。
