import axios from 'axios'

// 指向后端 AI 接口地址（已由用户提供）
const client = axios.create({
  baseURL: 'http://192.168.2.14:8080/api',
  timeout: 60000
})

/**
 * 调用后端 /chat 接口。
 * 返回格式：{ reply, sessionId, requestId }
 */
export async function sendMessage(message, history = [], sessionId = null, stream = false, onEvent = null) {
  try {
    const payload = { message, history, sessionId, stream, includeThoughts: true }

    // 若使用流式（SSE-like）返回，使用 fetch 读取原始文本流并解析 SSE 数据
    if (stream) {
      const base = (client.defaults && client.defaults.baseURL) ? client.defaults.baseURL.replace(/\/$/, '') : ''
      const url = base + '/ai/chat/stream'

      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (!resp.ok) throw new Error(`Stream request failed: ${resp.status}`)

      const reader = resp.body.getReader()
      const decoder = new TextDecoder('utf-8')
      let buf = ''
      let finalReply = ''
      let newSession = sessionId

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += decoder.decode(value, { stream: true })

        const parts = buf.split('\n\n')
        buf = parts.pop() || ''

        for (const part of parts) {
          const lines = part.split(/\r?\n/)
          const dataLines = lines.filter(l => l.startsWith('data:')).map(l => l.replace(/^data:\s?/, ''))
          if (dataLines.length === 0) continue
          const dataStr = dataLines.join('\n')

          if (dataStr === '[DONE]') continue

          try {
            const obj = JSON.parse(dataStr)
            if (onEvent) onEvent(obj)

            const chunk = obj?.data?.response || obj?.response || obj?.delta || obj?.content || obj?.text || ''
            if (chunk) finalReply += chunk
            newSession = obj?.sessionId || obj?.session_id || newSession
          } catch (e) {
            // 非 JSON 数据，直接当作文本处理
            if (onEvent) onEvent(dataStr)
            finalReply += dataStr
          }
        }
      }

      return { reply: finalReply, sessionId: newSession }
    }

    // 非流式：使用 axios 保持原有行为
    const resp = await client.post('/ai/chat', payload)
    const outer = resp?.data || {}
    const chatResp = outer.data || {}
    const innerData = chatResp.data || {}

    const reply = innerData.response || innerData.reply || chatResp.message || outer.message || ''
    const newSession = innerData.sessionId || innerData.session_id || sessionId
    const requestId = innerData.requestId || innerData.request_id

    return { reply, sessionId: newSession, requestId }
  } catch (err) {
    return { reply: `（本地模拟）已收到：${message}`, sessionId }
  }
}

