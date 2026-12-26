import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';

const LEGACY_CACHE_PREFIX = 'navihive-';

// 旧版本曾注册 sw.js 并缓存 HTML；当前版本不使用 SW，启动时清理僵尸注册和缓存。
async function cleanupLegacyServiceWorker(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
    }

    if (typeof caches !== 'undefined') {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => name.startsWith(LEGACY_CACHE_PREFIX))
          .map((name) => caches.delete(name))
      );
    }
  } catch {
    // 清理失败不阻塞应用启动，tombstone sw.js 仍会在浏览器更新时执行清理。
  }
}

void cleanupLegacyServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
