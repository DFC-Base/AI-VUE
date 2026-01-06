import { defineStore } from 'pinia'
import { ref } from 'vue'
import { sendMessage as apiSend } from '../services/api'

export const useChatStore = defineStore('chat', () => {
  // 读取本地 sessionId；若不存在，可在 initSession 时生成并保存到本地
  const storedSession = (typeof localStorage !== 'undefined') ? localStorage.getItem('chat_session_id') : null
  const sessionId = ref(storedSession || null)

  const generateSessionId = () => {
    try {
      if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
    } catch (e) {}
    return 's_' + Date.now().toString(36) + Math.random().toString(36).slice(2,8)
  }

  // 初始化：首次访问时生成 session 并保存到 localStorage（前端管理）
  const initSession = async () => {
    if (sessionId.value) return sessionId.value
    try {
      const id = generateSessionId()
      sessionId.value = id
      try { localStorage.setItem('chat_session_id', id) } catch (e) {}
      return id
    } catch (e) {
      return null
    }
  }

  const MESSAGES_KEY = 'chat_messages'

  const loadMessages = () => {
    try {
      const raw = localStorage.getItem(MESSAGES_KEY)
      if (!raw) return [{ role: 'assistant', content: '你好，我是 东方翠AI知识库，有什么可以帮您？' }]
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length) return parsed
      return [{ role: 'assistant', content: '你好，我是 东方翠AI知识库，有什么可以帮您？' }]
    } catch (e) {
      return [{ role: 'assistant', content: '你好，我是 东方翠AI知识库，有什么可以帮您？' }]
    }
  }

  const messages = ref(loadMessages())

  const persistMessages = () => {
    try { localStorage.setItem(MESSAGES_KEY, JSON.stringify(messages.value)) } catch (e) {}
  }

  const addMessage = (role, content) => {
    messages.value.push({ role, content })
    persistMessages()
  }

  const saveSession = (id) => {
    if (!id) return
    sessionId.value = id
    try { localStorage.setItem('chat_session_id', id) } catch (e) {}
  }

  const clearHistory = () => {
    messages.value = [{ role: 'assistant', content: '你好，我是 东方翠AI知识库，有什么可以帮您？' }]
    try { localStorage.removeItem(MESSAGES_KEY) } catch (e) {}
  }

  const sendMessage = async (text) => {
    addMessage('user', text)
    // add placeholder and remember its index
    addMessage('assistant', '正在生成回复...')
    const placeholderIndex = messages.value.length - 1

    try {
      let assembled = ''
      let thoughts = null

      const onEvent = (evt) => {
        // 解析事件：支持字符串或对象
        let newText = ''
        let newThoughts = null
        if (typeof evt === 'string') {
          newText = evt
        } else {
          newText = evt?.data?.response || evt?.response || evt?.delta || evt?.content || evt?.text || ''
          newThoughts = evt?.data?.thoughts || evt?.thoughts || evt?.thought || null
        }

        // 更新 thoughts（展示为小提示或折叠内容）
        if (newThoughts) {
          thoughts = newThoughts
          // attach to message object
          messages.value[placeholderIndex].thoughts = thoughts
        }

        if (!newText) return

        // 如果是首次收到内容，清空占位符
        if (messages.value[placeholderIndex].content === '正在生成回复...') messages.value[placeholderIndex].content = ''

        // 处理后端可能返回的“全量文本”或“增量文本”策略
        if (assembled && newText.startsWith(assembled)) {
          const suffix = newText.slice(assembled.length)
          if (suffix) {
            messages.value[placeholderIndex].content += suffix
            assembled += suffix
          }
        } else {
          // 非包含关系，直接替换为最新文本（防止重复）
          messages.value[placeholderIndex].content = newText
          assembled = newText
        }

        persistMessages()
      }

      const res = await apiSend(text, messages.value, sessionId.value, true, onEvent)

      const finalReply = res?.reply || assembled || '抱歉，未收到回复。'
      messages.value[placeholderIndex].content = finalReply
      if (res?.sessionId) saveSession(res.sessionId)
      persistMessages()
    } catch (e) {
      messages.value[placeholderIndex].content = '请求失败，请稍后重试。'
      persistMessages()
      console.error(e)
    }
  }

  return { messages, addMessage, sendMessage, sessionId, initSession, saveSession, clearHistory }
})
