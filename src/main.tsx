import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      (window as Window & { __ROYALORA_SW_UPDATE__?: () => void }).__ROYALORA_SW_UPDATE__ = () => {
        void updateSW(true);
      };
      window.dispatchEvent(new CustomEvent('royalora:sw-update-ready'));
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void registration.update().catch(() => undefined);
        }
      }, 10 * 60 * 1000);
    },
  });
}

declare global {
  interface Window {
    __BARONBET_BOOTED__?: boolean;
    __BARONBET_BOOT_TIMER__?: number;
    __BARONBET_SHOW_BOOT_ERROR__?: (title: string, detail: string) => void;
  }
}

function renderBootError(message: string) {
  if (typeof window.__BARONBET_SHOW_BOOT_ERROR__ === 'function') {
    window.__BARONBET_SHOW_BOOT_ERROR__('Uygulama başlatılamadı', message);
    return;
  }
  const rootEl = document.getElementById('root');
  if (!rootEl) return;
  const hasAppContent =
    rootEl.children.length > 0 && !rootEl.querySelector('[data-baronbet-splash="1"]');
  if (hasAppContent) return;

  const wrapper = document.createElement('div');
  wrapper.style.cssText =
    'min-height:100vh;background:#07080f;color:#f5f3ef;display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,-apple-system,sans-serif;';

  const card = document.createElement('div');
  card.style.cssText =
    'max-width:480px;width:100%;background:#101529;border:1px solid rgba(245,197,66,0.35);border-radius:16px;padding:24px;text-align:center;';

  const brand = document.createElement('div');
  brand.textContent = 'ROYALORA VİP';
  brand.style.cssText = 'color:#f5c542;font-weight:800;font-size:22px;margin-bottom:8px;';

  const title = document.createElement('h1');
  title.textContent = 'Uygulama başlatılamadı';
  title.style.cssText = 'font-size:17px;font-weight:700;margin:0 0 8px;';

  const detail = document.createElement('pre');
  detail.textContent = message;
  detail.style.cssText =
    'background:#07080f;border:1px solid rgba(251,113,133,0.35);color:#fda4af;border-radius:12px;padding:12px;font-size:12px;white-space:pre-wrap;word-break:break-word;text-align:left;margin:12px 0 16px;';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Sayfayı Yenile';
  btn.style.cssText =
    'min-height:44px;padding:0 24px;border-radius:12px;border:none;background:#f5c542;color:#171003;font-weight:700;font-size:14px;cursor:pointer;';
  btn.onclick = () => window.location.reload();

  card.append(brand, title, detail, btn);
  wrapper.append(card);
  rootEl.replaceChildren(wrapper);
}

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root elementi (#root) index.html içinde bulunamadı.');
}

try {
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
  window.__BARONBET_BOOTED__ = true;
  if (typeof window.__BARONBET_BOOT_TIMER__ === 'number') {
    window.clearTimeout(window.__BARONBET_BOOT_TIMER__);
    window.__BARONBET_BOOT_TIMER__ = undefined;
  }
} catch (err) {
  renderBootError(err instanceof Error ? err.message : String(err));
}
