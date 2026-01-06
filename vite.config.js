import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    host: '0.0.0.0', // 关键：让服务器监听所有网卡地址
    port: 5173, // 保持原端口（可选，默认就是5173）
    open: true // 启动后自动打开浏览器（可选）
  }
})
