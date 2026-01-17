import './style.css'

// VAPID Public Key
const VAPID_PUBLIC_KEY = 'ThisIsVapidPublicKey_YouNeedGeneratedYourSelf'

// Nest Pusher API 設定
const NESTPUSHER_API_URL = 'http://your_nest_pusher_com:8088/api/push'

// 將 base64 字串轉換為 Uint8Array
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

// 將 subscription 轉換為 Base64-URLEncoding 格式
function subscriptionToBase64(subscription: PushSubscription): string {
  const subscriptionJson = JSON.stringify(subscription.toJSON())
  return btoa(subscriptionJson)
}

// 將 Base64 轉換為 URL-Safe Base64 (舊格式備用)
function toURLSafeBase64(base64: string): string {
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

// 發送推播到 Nest Pusher
async function sendToNestPusher() {
  try {
    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.getSubscription()

    if (!subscription) {
      addLog('❌ 請先訂閱推播服務', 'error')
      return
    }

    // 轉換為標準 Base64 格式
    const base64Subscription = subscriptionToBase64(subscription)

    // 準備請求資料
    const requestData = {
      notifications: [
        {
          platform: 4,
          subscriptions_base64: [base64Subscription],
          title: 'Nest Pusher 測試推播',
          message: `這是從 Nest Pusher API 發送的測試訊息 (${new Date().toLocaleTimeString('zh-TW')})`,
        },
      ],
    }

    addLog('📤 正在發送到 Nest Pusher...', 'info')

    const response = await fetch(NESTPUSHER_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestData),
    })

    if (response.ok) {
      const result = await response.json()
      console.log('[Nest Pusher] 發送成功:', result)
      addLog('✅ Nest Pusher 發送成功！請檢查通知。', 'success')
    } else {
      const errorText = await response.text()
      console.error('[Nest Pusher] 發送失敗:', response.status, errorText)
      addLog(`❌ Nest Pusher 發送失敗 (${response.status}): ${errorText}`, 'error')
    }
  } catch (error) {
    console.error('[Nest Pusher] 發送錯誤:', error)
    addLog('❌ Nest Pusher 發送錯誤: ' + (error as Error).message, 'error')
  }
}

// 訂閱推播服務
async function subscribeToPush() {
  try {
    const registration = await navigator.serviceWorker.ready

    // 檢查是否已有訂閱
    const existingSubscription = await registration.pushManager.getSubscription()
    if (existingSubscription) {
      console.log('[Push] 已有訂閱:', existingSubscription)
      displaySubscription(existingSubscription)
      return existingSubscription
    }

    // 訂閱推播
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    })

    console.log('[Push] 訂閱成功:', subscription)
    displaySubscription(subscription)

    // 顯示成功訊息
    addLog('✅ 訂閱成功！請將下方資訊複製到後端伺服器。', 'success')
    addLog('📋 訂閱資訊：' + JSON.stringify(subscription.toJSON(), null, 2), 'info')

    return subscription
  } catch (error) {
    console.error('[Push] 訂閱失敗:', error)
    addLog('❌ 訂閱失敗: ' + (error as Error).message, 'error')
    throw error
  }
}

// 取消訂閱
async function unsubscribeFromPush() {
  try {
    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.getSubscription()

    if (subscription) {
      await subscription.unsubscribe()
      console.log('[Push] 已取消訂閱')
      addLog('✅ 已取消訂閱', 'success')
      clearSubscriptionDisplay()
    } else {
      addLog('⚠️ 目前沒有訂閱', 'warning')
    }
  } catch (error) {
    console.error('[Push] 取消訂閱失敗:', error)
    addLog('❌ 取消訂閱失敗: ' + (error as Error).message, 'error')
  }
}

// 顯示訂閱資訊
function displaySubscription(subscription: PushSubscription) {
  const subscriptionData = subscription.toJSON()
  const subscriptionInfo = document.getElementById('subscription-info')!

  // 計算 Base64 格式
  const base64Subscription = subscriptionToBase64(subscription)

  subscriptionInfo.innerHTML = `
    <div class="subscription-data">
      <h3>JSON 訂閱資訊</h3>
      <div class="copy-container">
        <button id="copy-btn" class="copy-btn">📋 複製 JSON</button>
      </div>
      <pre class="json-display">${JSON.stringify(subscriptionData, null, 2)}</pre>

      <h3 class="mt-4">Base64 Subscription (CLI 用)</h3>
      <p class="info-small">subscriptions_base64 格式，用於 Nest Pusher API</p>

      <div class="base64-section">
        <div class="copy-container">
          <button id="copy-base64-btn" class="copy-btn">📋 複製 Base64</button>
        </div>
        <pre class="json-display json-display-sm">${base64Subscription}</pre>
      </div>
    </div>
  `

  // 添加複製功能
  document.getElementById('copy-btn')!.addEventListener('click', () => {
    navigator.clipboard.writeText(JSON.stringify(subscriptionData, null, 2))
    addLog('✅ 已複製 JSON 到剪貼簿', 'success')
  })

  document.getElementById('copy-base64-btn')!.addEventListener('click', () => {
    navigator.clipboard.writeText(base64Subscription)
    addLog('✅ 已複製 Base64 到剪貼簿', 'success')
  })
}

// 清除訂閱顯示
function clearSubscriptionDisplay() {
  const subscriptionInfo = document.getElementById('subscription-info')!
  subscriptionInfo.innerHTML = '<p class="info-text">尚未訂閱推播服務</p>'
}

// 添加日誌
function addLog(message: string, type: 'info' | 'success' | 'error' | 'warning' = 'info') {
  const logContainer = document.getElementById('log-container')!
  const logEntry = document.createElement('div')
  logEntry.className = `log-entry log-${type}`
  logEntry.textContent = `[${new Date().toLocaleTimeString('zh-TW')}] ${message}`
  logContainer.insertBefore(logEntry, logContainer.firstChild)

  // 限制日誌數量
  while (logContainer.children.length > 50) {
    logContainer.removeChild(logContainer.lastChild!)
  }
}

// 檢查推播支援
function checkPushSupport(): boolean {
  if (!('serviceWorker' in navigator)) {
    addLog('❌ 此瀏覽器不支援 Service Worker', 'error')
    return false
  }

  if (!('PushManager' in window)) {
    addLog('❌ 此瀏覽器不支援 Push API', 'error')
    return false
  }

  if (!('Notification' in window)) {
    addLog('❌ 此瀏覽器不支援 Notification API', 'error')
    return false
  }

  addLog('✅ 瀏覽器支援推播功能', 'success')
  return true
}

// 請求通知權限
async function requestNotificationPermission(): Promise<boolean> {
  if (Notification.permission === 'granted') {
    addLog('✅ 已有通知權限', 'success')
    return true
  }

  if (Notification.permission === 'denied') {
    addLog('❌ 通知權限被拒絕，請在瀏覽器設定中允許通知', 'error')
    return false
  }

  const permission = await Notification.requestPermission()
  if (permission === 'granted') {
    addLog('✅ 通知權限已授予', 'success')
    return true
  }

  addLog('❌ 通知權限被拒絕', 'error')
  return false
}

// 測試本地通知
function testLocalNotification() {
  if (Notification.permission === 'granted') {
    const notification = new Notification('本地測試通知', {
      body: '這是一則本地測試訊息，表示通知功能正常運作',
      icon: '/vite.svg',
      badge: '/vite.svg',
    })
    addLog('✅ 已顯示本地測試通知', 'success')
  } else {
    addLog('❌ 沒有通知權限', 'error')
  }
}

// 初始化應用程式
async function init() {
  // 檢查支援
  if (!checkPushSupport()) {
    return
  }

  addLog('🔧 正在初始化...', 'info')

  // 等待 Service Worker 準備就緒
  try {
    const registration = await navigator.serviceWorker.ready
    addLog('✅ Service Worker 已就緒', 'success')

    // 檢查現有訂閱
    const existingSubscription = await registration.pushManager.getSubscription()
    if (existingSubscription) {
      addLog('📋 發現現有訂閱', 'info')
      displaySubscription(existingSubscription)
    }
  } catch (error) {
    addLog('❌ Service Worker 初始化失敗: ' + (error as Error).message, 'error')
  }

  // 綁定按鈕事件
  document.getElementById('subscribe-btn')!.addEventListener('click', async () => {
    const hasPermission = await requestNotificationPermission()
    if (hasPermission) {
      await subscribeToPush()
    }
  })

  document.getElementById('unsubscribe-btn')!.addEventListener('click', unsubscribeFromPush)
  document.getElementById('test-notification-btn')!.addEventListener('click', testLocalNotification)
  document.getElementById('nest-pusher-btn')!.addEventListener('click', sendToNestPusher)

  addLog('✅ 初始化完成', 'success')
}

// 渲染頁面
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div class="container">
    <h1>🔔 Web Push 推播測試</h1>
    <p class="subtitle">測試瀏覽器推播通知功能</p>

    <div class="card">
      <h2>控制面板</h2>
      <div class="button-group">
        <button id="subscribe-btn" class="btn btn-primary">📬 訂閱推播</button>
        <button id="unsubscribe-btn" class="btn btn-secondary">❌ 取消訂閱</button>
        <button id="test-notification-btn" class="btn btn-tertiary">🔔 測試本地通知</button>
        <button id="nest-pusher-btn" class="btn btn-nest-pusher">📤 發送到 Nest Pusher</button>
      </div>
      <div class="api-info">
        <p><strong>Nest Pusher API:</strong> ${NESTPUSHER_API_URL} | <strong>Platform:</strong> 4 (Web)</p>
      </div>
    </div>

    <div class="card">
      <h2>訂閱資訊</h2>
      <div id="subscription-info">
        <p class="info-text">尚未訂閱推播服務</p>
      </div>
    </div>

    <div class="card">
      <h2>操作日誌</h2>
      <div id="log-container" class="log-container">
        <div class="log-entry log-info">等待操作...</div>
      </div>
    </div>

    <div class="info-section">
      <h3>使用說明</h3>
      <ol>
        <li>點擊「訂閱推播」按鈕並允許通知權限</li>
        <li>複製 Base64 Subscription 用於 CLI 測試，或複製 JSON 用於後端整合</li>
        <li>點擊「發送到 Nest Pusher」測試推播功能</li>
        <li>若要在 localhost 測試，請使用 HTTPS 或 localhost（不支援 IP 位址）</li>
      </ol>

      <h4 class="mt-4">Nest Pusher CLI 使用方式</h4>
      <pre class="cli-example"># 單個推播
nest-pusher push --platform webpush --subscription "BASE64_SUBSCRIPTION" --message "測試"

# 從檔案讀取
nest-pusher push --platform webpush --subscription-file sub.b64 --message "測試"

# 指定標題
nest-pusher push --platform webpush --subscription "BASE64_SUBSCRIPTION" --title "標題" --message "內容"</pre>
    </div>
  </div>
`

// 啟動應用程式
init()
