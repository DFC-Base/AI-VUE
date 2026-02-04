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

  // 初始化：不在首次调用时生成 sessionId，等待后端返回后再保存（后端负责创建会话）
  const initSession = async () => {
    // 如果已有 sessionId（来自 localStorage），直接返回；否则返回 null，不主动生成
    return sessionId.value || null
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
  const latestReferences = ref([])

  const stripRefTags = (text) => {
    try {
      if (!text || typeof text !== 'string') return text
      return text.replace(/<ref[\s\S]*?<\/ref>/gi, '').trim()
    } catch (e) {
      return text
    }
  }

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
        let eventName = null
        let payload = null

        if (typeof evt === 'string') {
          payload = evt
        } else if (evt && typeof evt === 'object' && ('event' in evt || 'data' in evt)) {
          eventName = evt.event || null
          payload = evt.data || evt
        } else {
          payload = evt
        }

        // 支持后端发送的 complete 事件（包含 answer 和 references）
        if (eventName === 'complete' || payload?.type === 'complete') {
          const data = payload?.data || payload
          const finalAnswer = data?.answer || assembled || ''
          const cleaned = stripRefTags(finalAnswer)
          messages.value[placeholderIndex].content = cleaned
          messages.value[placeholderIndex].type = 'complete'
          if (Array.isArray(data?.references)) {
            messages.value[placeholderIndex].references = data.references
            latestReferences.value = data.references
          }
          if (data?.thoughts) {
            messages.value[placeholderIndex].thoughts = data.thoughts
          }
          persistMessages()
          return
        }

        // 普通消息（增量或全量文本）
        let newText = ''
        let newThoughts = null
        newText = payload?.data?.response || payload?.response || payload?.delta || payload?.content || payload?.text || payload || ''
        newThoughts = payload?.data?.thoughts || payload?.thoughts || payload?.thought || null

        if (!newText) return

        if (messages.value[placeholderIndex].content === '正在生成回复...') messages.value[placeholderIndex].content = ''

        if (assembled && newText.startsWith(assembled)) {
          const suffix = newText.slice(assembled.length)
          if (suffix) {
            messages.value[placeholderIndex].content += suffix
            assembled += suffix
          }
        } else {
          messages.value[placeholderIndex].content = newText
          assembled = newText
        }

        if (newThoughts) {
          thoughts = newThoughts
          messages.value[placeholderIndex].thoughts = thoughts
        }

        persistMessages()
      }

      const res = await apiSend(text, messages.value, sessionId.value, true, onEvent)

      let finalReply = res?.reply || assembled || '抱歉，未收到回复。'
      finalReply = stripRefTags(finalReply)
      messages.value[placeholderIndex].content = finalReply
      if (res?.sessionId) saveSession(res.sessionId)
      persistMessages()
    } catch (e) {
      messages.value[placeholderIndex].content = '请求失败，请稍后重试。'
      persistMessages()
      console.error(e)
    }
  }

  return { messages, addMessage, sendMessage, sessionId, initSession, saveSession, clearHistory, latestReferences }
})
