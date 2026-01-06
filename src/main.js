import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import './styles.css'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)

// 在应用启动时初始化 session（若无则生成并保存到本地）
import { useChatStore } from './stores/chat'
// 使用 app 注册的 pinia，直接调用 useChatStore() 可获得同一实例
const chatStore = useChatStore()
chatStore.initSession().catch(() => {})

app.mount('#app')
