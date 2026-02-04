<template>
  <div>
    <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 16px;border-bottom:1px solid #f0f0f0;font-size:12px;color:#666">
      <div>会话ID: <strong>{{ store.sessionId }}</strong></div>
      <div>
        <button @click="onClearHistory" style="margin-left:8px;padding:6px 10px;border-radius:6px;border:1px solid #ddd;background:#fff;cursor:pointer">清除历史</button>
      </div>
    </div>
    <div class="chat-window" ref="win">
      <div v-for="(m, i) in store.messages" :key="i" :class="['msg', m.role]">
        <div class="avatar" :class="m.role">
          <template v-if="m.role === 'assistant'">
            <img src="/src/img/logo1.png" alt="logo" @error="logoAvailable = false" @load="logoAvailable = true" v-if="logoAvailable" />
            <span class="label" v-else>AI</span>
          </template>
          <template v-else>你</template>
        </div>
        <div :class="['bubble', { typing: m.content === '正在生成回复...' }]">
          <div class="content">{{ m.content }}</div>
          <div v-if="m.thoughts" class="thoughts">思路：{{ m.thoughts }}</div>
          <div v-if="m.references && m.references.length && m.type === 'complete'" class="references" style="margin-top:8px;padding-top:8px;border-top:1px dashed #eee">
            <div style="font-size:12px;color:#444;margin-bottom:6px">引用文档：</div>
            <ul style="padding-left:18px;margin:0">
              <li v-for="(r, idx) in m.references" :key="idx" style="margin-bottom:6px;font-size:13px">
                <a :href="r.downloadUrl" target="_blank" rel="noopener noreferrer" style="color:#1583ff">{{ r.docName || r.name || '文档' }}</a>
                <a :href="r.downloadUrl" target="_blank" rel="noopener noreferrer" style="margin-left:8px;font-size:12px;color:#666">下载</a>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>

    <div class="input-area">
      <input v-model="text" @keyup.enter="onSend" placeholder="输入消息并回车发送（示例：Hi）" />
      <button @click="onSend">发送</button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick, computed, watch } from 'vue'
import { useChatStore } from '../stores/chat'

const store = useChatStore()
const text = ref('')
const win = ref(null)
const sending = ref(false)
const logoAvailable = ref(true) // 全局 logo 可用标记，图片加载失败时回退为文字

const scrollToBottom = () => {
  nextTick(() => {
    if (win.value) win.value.scrollTop = win.value.scrollHeight
  })
}

onMounted(() => scrollToBottom())

const onSend = async () => {
  const v = text.value && text.value.trim()
  if (!v || sending.value) return
  try {
    sending.value = true
    await store.sendMessage(v)
    text.value = ''
    scrollToBottom()
  } finally {
    sending.value = false
  }
}

// 当消息变化（包括流式追加内容）时自动滚动到底部
watch( store.messages, () => {
  scrollToBottom()
}, { deep: true })

const onClearHistory = async () => {
  if (!confirm('确认要清除聊天历史吗？此操作不可撤销。')) return
 localStorage.removeItem('chat_session_id'); // 清空所有 sessionStorage 数据
  // 刷新页面以确保 UI 与状态完全重置
  store.clearHistory()
  scrollToBottom()
}


</script>
