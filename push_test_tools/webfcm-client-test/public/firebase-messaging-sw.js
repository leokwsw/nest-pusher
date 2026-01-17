// Service Worker for FCM
importScripts('https://www.gstatic.com/firebasejs/12.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/12.8.0/firebase-messaging-compat.js');

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyAdsbINkh260Ui6myZG5GY0IbONGPIB5_w",
  authDomain: "home-pusher.firebaseapp.com",
  projectId: "home-pusher",
  storageBucket: "home-pusher.firebasestorage.app",
  messagingSenderId: "488731234234",
  appId: "1:488731234234:web:64924c5f9bf5f448159783",
  measurementId: "G-DN96V603G6"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Retrieve Firebase Messaging object
const messaging = firebase.messaging();

// Handle background messages
messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message:', payload);

  // Customize notification
  const notificationTitle = payload.notification?.title || '推播通知';
  const notificationOptions = {
    body: payload.notification?.body || '',
    icon: '/vite.svg',
    badge: '/vite.svg',
    data: payload.data
  };

  return self.registration.showNotification(notificationTitle, notificationOptions);
});
