import { io } from 'socket.io-client';
import { getApiBase } from './api';

let socketInstance = null;
const listenersMap = new Map();
const connectionListeners = new Set();

const TRACKED_EVENTS = [
  'new_sos',
  'sos_status_changed',
  'sos_deleted',
  'new_feedback',
  'feedback_status_changed',
  'feedback_deleted',
  'notifications_changed',
  'notification_created',
  'notification_updated',
  'notification_deleted',
  'stats_update',
  'activity_update',
];

export function getSocketServerUrl() {
  return getApiBase().replace(/\/api\/?$/, '');
}

export function isSocketConnected() {
  return Boolean(socketInstance && socketInstance.connected);
}

export function initSocket() {
  if (socketInstance && socketInstance.connected) {
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.connect();
    return socketInstance;
  }

  const socketUrl = getSocketServerUrl();
  socketInstance = io(socketUrl, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 20000,
    autoConnect: true,
  });

  socketInstance.on('connect', () => {
    connectionListeners.forEach((cb) => {
      try {
        cb(true);
      } catch {}
    });
  });

  socketInstance.on('disconnect', () => {
    connectionListeners.forEach((cb) => {
      try {
        cb(false);
      } catch {}
    });
  });

  TRACKED_EVENTS.forEach((eventName) => {
    socketInstance.on(eventName, (data) => {
      const callbacks = listenersMap.get(eventName);
      if (callbacks) {
        callbacks.forEach((cb) => {
          try {
            cb(data);
          } catch (err) {
            console.error(`Lỗi xử lý sự kiện Socket.IO [${eventName}]:`, err);
          }
        });
      }
    });
  });

  return socketInstance;
}

export function subscribeSocketEvent(eventName, callback) {
  initSocket();
  if (!listenersMap.has(eventName)) {
    listenersMap.set(eventName, new Set());
  }
  listenersMap.get(eventName).add(callback);

  return () => {
    const set = listenersMap.get(eventName);
    if (set) {
      set.delete(callback);
    }
  };
}

export function subscribeConnectionStatus(callback) {
  initSocket();
  connectionListeners.add(callback);
  callback(isSocketConnected());
  return () => {
    connectionListeners.delete(callback);
  };
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
  listenersMap.clear();
  connectionListeners.clear();
}
