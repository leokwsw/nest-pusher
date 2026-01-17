import './style.css'
import viteLogo from '/vite.svg'
import { initializeApp } from "firebase/app";
import { getMessaging, getToken, onMessage } from "firebase/messaging";

// Firebase configuration
const firebaseConfig = {
  apiKey: "api_key",
  authDomain: "example.firebaseapp.com",
  projectId: "project_id",
  storageBucket: "example.firebasestorage.app",
  messagingSenderId: "1234567890",
  appId: "1:123456789:web:123467687665756",
  measurementId: "G-1234455675"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const messaging = getMessaging(app);

// DOM elements
let tokenDisplay: HTMLParagraphElement;
let statusDisplay: HTMLParagraphElement;
let pushButton: HTMLButtonElement;

// Request notification permission and get FCM token
async function requestPermissionAndGetToken() {
  statusDisplay.textContent = '正在請求通知權限...';

  try {
    // Request notification permission
    const permission = await Notification.requestPermission();

    if (permission === 'granted') {
      statusDisplay.textContent = '通知權限已授予，正在取得 Token...';

      // Get FCM token
      const token = await getToken(messaging, {
        vapidKey: 'FirebaseAdmin網路金鑰', // 需要在 Firebase Console 設置
        serviceWorkerRegistration: await navigator.serviceWorker.register('/firebase-messaging-sw.js')
      });

      if (token) {
        tokenDisplay.textContent = `FCM Token: ${token}`;
        statusDisplay.textContent = 'FCM Token 已取得！';
        pushButton.disabled = false;
      } else {
        statusDisplay.textContent = '無法取得 FCM Token';
      }
    } else {
      statusDisplay.textContent = '通知權限被拒絕';
    }
  } catch (error) {
    statusDisplay.textContent = `錯誤: ${error}`;
    console.error('Error getting FCM token:', error);
  }
}

// Send push notification using custom API
async function sendPushToSelf() {
  const tokenText = tokenDisplay.textContent;
  if (!tokenText || !tokenText.startsWith('FCM Token:')) {
    statusDisplay.textContent = '請先取得 FCM Token';
    return;
  }

  const token = tokenText.replace('FCM Token:', '').trim();
  statusDisplay.textContent = '正在發送推播通知...';

  try {
    const response = await fetch('http://your_nest_pusher_com:8088/api/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        notifications: [{
          platform: 3,  // 3 = WebFcm
          tokens: [token],
          title: '測試推播',
          message: '這是一條發送給自己的推播通知！',
          sound: 'default',
          data: {
            timestamp: Date.now().toString()
          }
        }]
      })
    });

    const result = await response.json();

    if (response.ok) {
      statusDisplay.textContent = `推播發送成功！${JSON.stringify(result)}`;
    } else {
      statusDisplay.textContent = `發送失敗: ${JSON.stringify(result)}`;
    }
  } catch (error) {
    statusDisplay.textContent = `錯誤: ${error}`;
    console.error('Error sending push:', error);
  }
}

// Handle incoming messages when app is in foreground
onMessage(messaging, (payload) => {
  console.log('Received foreground message:', payload);

  // Show notification when app is in foreground
  if (payload.notification) {
    const title = payload.notification.title || '推播通知';
    const options = {
      body: payload.notification.body || '',
      icon: '/vite.svg',
      badge: '/vite.svg'
    };

    new Notification(title, options);
  }
});

// Setup UI
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div>
    <a href="https://vite.dev" target="_blank">
      <img src="${viteLogo}" class="logo" alt="Vite logo" />
    </a>
    <h1>Web FCM 推播測試</h1>
    <div class="card">
      <button id="requestPermission" type="button">請求通知權限</button>
      <button id="sendPush" type="button" disabled>發送推播給自己</button>
    </div>
    <div class="info">
      <p id="status">準備就緒</p>
      <p id="token" class="token-display">尚未取得 FCM Token</p>
    </div>
  </div>
`;

// Get DOM elements
statusDisplay = document.querySelector<HTMLParagraphElement>('#status')!;
tokenDisplay = document.querySelector<HTMLParagraphElement>('#token')!;
pushButton = document.querySelector<HTMLButtonElement>('#sendPush')!;

// Setup event listeners
document.querySelector<HTMLButtonElement>('#requestPermission')!.addEventListener('click', requestPermissionAndGetToken);
pushButton.addEventListener('click', sendPushToSelf);
