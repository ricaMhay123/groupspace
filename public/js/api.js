/**
 * GroupSpace API Client & Shared Utilities
 */

function getApiBaseUrl() {
  const custom = localStorage.getItem('groupspace_api_url');
  if (custom !== null) return custom;
  if (window.location.protocol === 'file:') {
    return 'https://groupspace-w50r.onrender.com';
  }
  if (window.location.port === '5500') {
    return 'https://groupspace-w50r.onrender.com';
  }
  return '';
}

async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem('groupspace_token');
  const baseUrl = getApiBaseUrl();
  const fullUrl = endpoint.startsWith('http') ? endpoint : `${baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(fullUrl, {
      credentials: 'include',
      ...options,
      headers
    });
  } catch (netErr) {
    if (window.location.hostname.includes('render.com') || window.location.protocol === 'https:') {
      throw new Error('Cannot connect to GroupSpace server. If Render was asleep on the free tier, please wait ~30 seconds and refresh.');
    }
    if (window.location.protocol === 'file:') {
      throw new Error('Cannot connect to GroupSpace. Please open https://groupspace-w50r.onrender.com in your browser.');
    }
    throw new Error('Cannot connect to the GroupSpace server. Please ensure the server is running.');
  }

  if (response.status === 401) {
    localStorage.removeItem('groupspace_token');
    localStorage.removeItem('groupspace_user');
    if (!window.location.pathname.endsWith('login.html') && !window.location.pathname.endsWith('register.html') && !window.location.pathname.endsWith('index.html')) {
      window.location.href = 'login.html';
    }
    throw new Error('Session expired. Please log in again.');
  }

  const data = await response.json().catch(() => ({ success: false, message: 'Server response error.' }));

  if (!response.ok) {
    throw new Error(data.message || 'Request failed.');
  }

  return data;
}

// Protocol warning banner check
document.addEventListener('DOMContentLoaded', () => {
  if (window.location.protocol === 'file:') {
    const banner = document.createElement('div');
    banner.style.cssText = 'position:fixed;top:0;left:0;right:0;background:#ff4d4f;color:#fff;padding:12px 20px;text-align:center;font-weight:600;font-size:14px;z-index:999999;box-shadow:0 4px 12px rgba(0,0,0,0.3);';
    banner.innerHTML = '⚠️ You opened this page directly as a file. API requests will fail. Please run <code>npm start</code> in terminal and navigate to <a href="http://localhost:3001" style="color:#fff;text-decoration:underline;">http://localhost:3001</a>.';
    document.body.prepend(banner);
  }
});

async function checkAuth() {
  const token = localStorage.getItem('groupspace_token');
  if (!token) {
    if (!window.location.pathname.endsWith('login.html') && !window.location.pathname.endsWith('register.html') && !window.location.pathname.endsWith('index.html')) {
      window.location.href = 'login.html';
    }
    return null;
  }

  try {
    const res = await apiFetch('/api/auth/me');
    return res.data;
  } catch (err) {
    localStorage.removeItem('groupspace_token');
    localStorage.removeItem('groupspace_user');
    window.location.href = 'login.html';
    return null;
  }
}

async function logoutUser() {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } catch (e) {
    // Ignore network error on logout
  }
  localStorage.removeItem('groupspace_token');
  localStorage.removeItem('groupspace_user');
  localStorage.removeItem('groupspace_active_group_id');
  window.location.href = 'login.html';
}

// Keep tabs in sync if another tab logs out or switches to a different account
if (!window.__gsStorageSessionSyncBound) {
  window.__gsStorageSessionSyncBound = true;
  window.addEventListener('storage', (e) => {
    if (!e || (e.key !== 'groupspace_token' && e.key !== 'groupspace_user')) return;
    const path = window.location.pathname || '';
    if (path.endsWith('login.html') || path.endsWith('register.html') || path.endsWith('index.html')) {
      return;
    }
    const nextToken = localStorage.getItem('groupspace_token');
    if (!nextToken) {
      window.location.href = 'login.html';
      return;
    }
    if (e.key === 'groupspace_token' && e.oldValue && e.newValue && e.oldValue !== e.newValue) {
      localStorage.removeItem('groupspace_active_group_id');
      window.location.href = 'workspaces.html';
    }
  });
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span>${type === 'success' ? '✅' : '⚠️'}</span>
    <span>${escapeHtml(message)}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ================= MINIMAL CENTERED CONFIRM DIALOG (replaces native confirm()) ================= */
(function () {
  if (window.gsConfirm) return;

  function injectStyles() {
    if (document.getElementById('gs-confirm-styles')) return;
    const style = document.createElement('style');
    style.id = 'gs-confirm-styles';
    style.textContent = `
      .gs-confirm-overlay {
        position: fixed; inset: 0; z-index: 100000;
        display: flex; align-items: center; justify-content: center; padding: 16px;
        background: rgba(15, 23, 42, 0.38);
        backdrop-filter: blur(2px); -webkit-backdrop-filter: blur(2px);
        opacity: 0; transition: opacity 0.16s ease;
      }
      .gs-confirm-overlay.open { opacity: 1; }
      .gs-confirm-card {
        width: 100%; max-width: 360px; box-sizing: border-box;
        background: var(--card, #ffffff); color: var(--text, #0f172a);
        border: 1px solid var(--border, #e2e8f0); border-radius: 16px;
        padding: 22px 22px 18px; text-align: center;
        box-shadow: 0 20px 50px -12px rgba(15, 23, 42, 0.35);
        transform: translateY(6px) scale(0.97); transition: transform 0.16s ease;
      }
      .gs-confirm-overlay.open .gs-confirm-card { transform: none; }
      .gs-confirm-title { margin: 0 0 6px; font-size: 16px; font-weight: 700; line-height: 1.3; }
      .gs-confirm-message {
        margin: 0 0 18px; font-size: 13.5px; line-height: 1.5; white-space: pre-line;
        color: var(--gray, #64748b); word-break: break-word;
      }
      .gs-confirm-actions { display: flex; gap: 10px; }
      .gs-confirm-actions button {
        flex: 1; min-height: 42px; padding: 9px 14px; border-radius: 10px;
        font-size: 14px; font-weight: 600; cursor: pointer; font-family: inherit;
        border: 1px solid var(--border, #cbd5e1);
        background: var(--card, #ffffff); color: var(--text, #0f172a);
      }
      .gs-confirm-actions button:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
      .gs-confirm-actions .gs-confirm-ok { background: #2563eb; border-color: #2563eb; color: #ffffff; }
      .gs-confirm-actions .gs-confirm-ok.danger { background: #dc2626; border-color: #dc2626; }
      @media (prefers-reduced-motion: reduce) {
        .gs-confirm-overlay, .gs-confirm-card { transition: none; }
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * gsConfirm(message, { title, confirmText, cancelText, danger }) -> Promise<boolean>
   * Small centered yes/no popup. Resolves true on confirm, false on cancel / Esc / backdrop click.
   */
  window.gsConfirm = function (message, opts) {
    opts = opts || {};
    injectStyles();
    return new Promise((resolve) => {
      const previouslyFocused = document.activeElement;
      const overlay = document.createElement('div');
      overlay.className = 'gs-confirm-overlay';

      const card = document.createElement('div');
      card.className = 'gs-confirm-card';
      card.setAttribute('role', 'alertdialog');
      card.setAttribute('aria-modal', 'true');

      const title = document.createElement('h3');
      title.className = 'gs-confirm-title';
      title.textContent = opts.title || (opts.danger ? 'Are you sure?' : 'Please confirm');
      title.id = 'gsConfirmTitle';
      const msg = document.createElement('p');
      msg.className = 'gs-confirm-message';
      msg.id = 'gsConfirmMessage';
      msg.textContent = String(message || '');
      card.setAttribute('aria-labelledby', 'gsConfirmTitle');
      card.setAttribute('aria-describedby', 'gsConfirmMessage');

      const actions = document.createElement('div');
      actions.className = 'gs-confirm-actions';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'gs-confirm-cancel';
      cancelBtn.textContent = opts.cancelText || 'Cancel';
      const okBtn = document.createElement('button');
      okBtn.type = 'button';
      okBtn.className = 'gs-confirm-ok' + (opts.danger ? ' danger' : '');
      okBtn.textContent = opts.confirmText || (opts.danger ? 'Delete' : 'Yes');
      actions.appendChild(cancelBtn);
      actions.appendChild(okBtn);

      card.appendChild(title);
      card.appendChild(msg);
      card.appendChild(actions);
      overlay.appendChild(card);
      document.body.appendChild(overlay);
      requestAnimationFrame(() => overlay.classList.add('open'));

      let done = false;
      function finish(result) {
        if (done) return;
        done = true;
        document.removeEventListener('keydown', onKey, true);
        overlay.classList.remove('open');
        setTimeout(() => overlay.remove(), 160);
        if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
          try { previouslyFocused.focus(); } catch (e) {}
        }
        resolve(result);
      }
      function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
        else if (e.key === 'Tab') {
          e.preventDefault();
          (document.activeElement === okBtn ? cancelBtn : okBtn).focus();
        }
      }
      document.addEventListener('keydown', onKey, true);
      cancelBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); finish(false); });
      okBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); finish(true); });
      overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) finish(false); });
      // Destructive prompts focus Cancel first so a stray Enter never deletes.
      (opts.danger ? cancelBtn : okBtn).focus();
    });
  };

  /**
   * gsPrompt(message, defaultValue, opts) -> Promise<string|null>
   * Centered in-page prompt dialog replacing native browser prompt().
   * Resolves with entered string on OK / Enter, or null on Cancel / Esc / backdrop click.
   */
  window.gsPrompt = function (message, defaultValue, opts) {
    opts = opts || {};
    injectStyles();
    return new Promise((resolve) => {
      const previouslyFocused = document.activeElement;
      const overlay = document.createElement('div');
      overlay.className = 'gs-confirm-overlay';

      const card = document.createElement('div');
      card.className = 'gs-confirm-card';
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-modal', 'true');

      const title = document.createElement('h3');
      title.className = 'gs-confirm-title';
      title.textContent = opts.title || 'Enter Value';
      title.id = 'gsPromptTitle';

      const msg = document.createElement('p');
      msg.className = 'gs-confirm-message';
      msg.id = 'gsPromptMessage';
      msg.textContent = String(message || '');

      const input = document.createElement('input');
      input.type = opts.inputType || 'text';
      input.className = 'gs-prompt-input';
      input.value = defaultValue != null ? String(defaultValue) : '';
      if (opts.placeholder) input.placeholder = opts.placeholder;
      input.style.cssText = 'width:100%; box-sizing:border-box; padding:9px 12px; margin:0 0 16px; border:1px solid var(--border, #cbd5e1); border-radius:10px; font-size:14px; background:var(--bg, #f8fafc); color:var(--text, #0f172a); outline:none; font-family:inherit; transition:border-color 0.15s ease;';
      input.addEventListener('focus', () => { input.style.borderColor = '#2563eb'; });
      input.addEventListener('blur', () => { input.style.borderColor = 'var(--border, #cbd5e1)'; });

      card.setAttribute('aria-labelledby', 'gsPromptTitle');
      if (message) card.setAttribute('aria-describedby', 'gsPromptMessage');

      const actions = document.createElement('div');
      actions.className = 'gs-confirm-actions';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'gs-confirm-cancel';
      cancelBtn.textContent = opts.cancelText || 'Cancel';
      const okBtn = document.createElement('button');
      okBtn.type = 'button';
      okBtn.className = 'gs-confirm-ok';
      okBtn.textContent = opts.confirmText || opts.okText || 'OK';
      actions.appendChild(cancelBtn);
      actions.appendChild(okBtn);

      card.appendChild(title);
      if (message) card.appendChild(msg);
      card.appendChild(input);
      card.appendChild(actions);
      overlay.appendChild(card);
      document.body.appendChild(overlay);

      requestAnimationFrame(() => {
        overlay.classList.add('open');
        input.focus();
        input.select();
      });

      let done = false;
      function finish(val) {
        if (done) return;
        done = true;
        document.removeEventListener('keydown', onKey, true);
        overlay.classList.remove('open');
        setTimeout(() => overlay.remove(), 160);
        if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
          try { previouslyFocused.focus(); } catch (e) {}
        }
        resolve(val);
      }

      function onKey(e) {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          finish(null);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          finish(input.value);
        }
      }

      document.addEventListener('keydown', onKey, true);
      cancelBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); finish(null); });
      okBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); finish(input.value); });
      overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) finish(null); });
    });
  };

  /**
   * gsAlert(message, opts) -> Promise<void>
   * Centered in-page alert dialog replacing native browser alert().
   */
  window.gsAlert = function (message, opts) {
    opts = opts || {};
    injectStyles();
    return new Promise((resolve) => {
      const previouslyFocused = document.activeElement;
      const overlay = document.createElement('div');
      overlay.className = 'gs-confirm-overlay';

      const card = document.createElement('div');
      card.className = 'gs-confirm-card';
      card.setAttribute('role', 'alertdialog');
      card.setAttribute('aria-modal', 'true');

      const title = document.createElement('h3');
      title.className = 'gs-confirm-title';
      title.textContent = opts.title || 'Notice';

      const msg = document.createElement('p');
      msg.className = 'gs-confirm-message';
      msg.textContent = String(message || '');

      const actions = document.createElement('div');
      actions.className = 'gs-confirm-actions';
      const okBtn = document.createElement('button');
      okBtn.type = 'button';
      okBtn.className = 'gs-confirm-ok';
      okBtn.textContent = opts.okText || 'OK';
      actions.appendChild(okBtn);

      card.appendChild(title);
      card.appendChild(msg);
      card.appendChild(actions);
      overlay.appendChild(card);
      document.body.appendChild(overlay);

      requestAnimationFrame(() => {
        overlay.classList.add('open');
        okBtn.focus();
      });

      let done = false;
      function finish() {
        if (done) return;
        done = true;
        document.removeEventListener('keydown', onKey, true);
        overlay.classList.remove('open');
        setTimeout(() => overlay.remove(), 160);
        if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
          try { previouslyFocused.focus(); } catch (e) {}
        }
        resolve();
      }

      function onKey(e) {
        if (e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          finish();
        }
      }

      document.addEventListener('keydown', onKey, true);
      okBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); finish(); });
      overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) finish(); });
    });
  };

  /* =========================================================
     CUSTOM ROUNDED GROUPSPACE SELECT DROPDOWN PORTAL
     Replaces OS grey popup on modal/page select.form-control elements
     ========================================================= */
  (function initCustomSelectDropdowns() {
    const SKIP_IDS = new Set(['groupSwitcher', 'noteFolderSelect']);
    let activePortalMenu = null;
    let activeTriggerBtn = null;
    let activeSelectEl = null;
    let focusedOptionIdx = -1;

    function closeActivePortal(restoreFocus = false) {
      if (activePortalMenu && activePortalMenu.parentNode) {
        activePortalMenu.parentNode.removeChild(activePortalMenu);
      }
      if (activeTriggerBtn) {
        activeTriggerBtn.classList.remove('is-open');
        activeTriggerBtn.setAttribute('aria-expanded', 'false');
        if (restoreFocus) {
          try { activeTriggerBtn.focus(); } catch (_) {}
        }
      }
      activePortalMenu = null;
      activeTriggerBtn = null;
      activeSelectEl = null;
      focusedOptionIdx = -1;
    }

    function syncTriggerLabel(selectEl) {
      const trigger = selectEl && selectEl._gsTriggerBtn;
      const labelSpan = selectEl && selectEl._gsLabelSpan;
      if (!trigger || !labelSpan) return;
      const selOpt = selectEl.options[selectEl.selectedIndex] || selectEl.options[0] || null;
      const text = selOpt ? (selOpt.textContent || selOpt.label || '').trim() : 'Select...';
      labelSpan.textContent = text;
      labelSpan.classList.toggle('is-placeholder', Boolean(selOpt && selOpt.value === ''));
      trigger.disabled = Boolean(selectEl.disabled);
    }

    function renderPortalOptions(selectEl, triggerBtn) {
      if (!activePortalMenu) return;
      activePortalMenu.innerHTML = '';
      const opts = Array.from(selectEl.options || []);
      const curIdx = selectEl.selectedIndex;

      opts.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gs-select-option' + (idx === curIdx ? ' is-selected' : '');
        btn.setAttribute('role', 'option');
        btn.setAttribute('aria-selected', idx === curIdx ? 'true' : 'false');
        btn.disabled = Boolean(opt.disabled);

        const textSpan = document.createElement('span');
        textSpan.className = 'gs-select-option-text';
        textSpan.textContent = (opt.textContent || opt.label || '').trim();
        btn.appendChild(textSpan);

        if (idx === curIdx) {
          const check = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          check.setAttribute('width', '14');
          check.setAttribute('height', '14');
          check.setAttribute('viewBox', '0 0 24 24');
          check.setAttribute('fill', 'none');
          check.setAttribute('stroke', 'currentColor');
          check.setAttribute('stroke-width', '2.5');
          check.setAttribute('stroke-linecap', 'round');
          check.setAttribute('stroke-linejoin', 'round');
          check.setAttribute('aria-hidden', 'true');
          check.innerHTML = '<polyline points="20 6 9 17 4 12"></polyline>';
          btn.appendChild(check);
        }

        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (opt.disabled) return;
          const prevVal = selectEl.value;
          selectEl.selectedIndex = idx;
          syncTriggerLabel(selectEl);
          closeActivePortal(true);
          if (prevVal !== selectEl.value) {
            selectEl.dispatchEvent(new Event('change', { bubbles: true }));
          }
        });

        activePortalMenu.appendChild(btn);
      });

      focusedOptionIdx = Math.max(0, curIdx);

      // Position menu cleanly using viewport coordinates so modal overflow never clips it
      const rect = triggerBtn.getBoundingClientRect();
      const desiredWidth = Math.max(rect.width, 180);
      activePortalMenu.style.width = `${Math.min(desiredWidth, window.innerWidth - 16)}px`;
      activePortalMenu.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - desiredWidth - 8))}px`;

      const menuH = Math.min(260, activePortalMenu.scrollHeight || 220);
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      if (spaceBelow < menuH + 10 && spaceAbove > spaceBelow) {
        const topPos = Math.max(8, rect.top - menuH - 6);
        activePortalMenu.style.top = `${topPos}px`;
      } else {
        activePortalMenu.style.top = `${Math.min(window.innerHeight - menuH - 8, rect.bottom + 6)}px`;
      }

      const selectedBtn = activePortalMenu.querySelector('.gs-select-option.is-selected');
      if (selectedBtn && typeof selectedBtn.scrollIntoView === 'function') {
        selectedBtn.scrollIntoView({ block: 'nearest' });
      }
    }

    function openPortalForSelect(selectEl, triggerBtn) {
      if (selectEl.disabled) return;
      if (activeSelectEl === selectEl && activePortalMenu) {
        closeActivePortal(false);
        return;
      }
      closeActivePortal(false);

      const menu = document.createElement('div');
      menu.className = 'gs-select-portal-menu';
      menu.setAttribute('role', 'listbox');
      document.body.appendChild(menu);

      activePortalMenu = menu;
      activeTriggerBtn = triggerBtn;
      activeSelectEl = selectEl;
      triggerBtn.classList.add('is-open');
      triggerBtn.setAttribute('aria-expanded', 'true');

      renderPortalOptions(selectEl, triggerBtn);
    }

    function shouldEnhanceSelect(selectEl) {
      if (!selectEl || selectEl.tagName !== 'SELECT') return false;
      if (selectEl.dataset.gsEnhanced === '1' || selectEl.dataset.nativeSelect === '1') return false;
      if (SKIP_IDS.has(selectEl.id)) return false;
      if (!selectEl.classList.contains('form-control')) return false;
      if (selectEl.multiple || selectEl.hidden) return false;
      if (selectEl.style.display === 'none' || selectEl.getAttribute('aria-hidden') === 'true') return false;
      return true;
    }

    function enhanceSelect(selectEl) {
      if (!shouldEnhanceSelect(selectEl)) return;
      selectEl.dataset.gsEnhanced = '1';

      const wrap = document.createElement('div');
      const isInline = selectEl.style.width === 'auto';
      wrap.className = 'gs-select-wrap' + (isInline ? ' gs-select-inline' : '');
      selectEl.parentNode.insertBefore(wrap, selectEl);
      wrap.appendChild(selectEl);

      selectEl.classList.add('gs-native-select-hidden');
      selectEl.tabIndex = -1;
      selectEl.setAttribute('aria-hidden', 'true');

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'gs-select-trigger';
      trigger.setAttribute('aria-haspopup', 'listbox');
      trigger.setAttribute('aria-expanded', 'false');
      if (selectEl.id) trigger.setAttribute('data-for-select', selectEl.id);

      const labelSpan = document.createElement('span');
      labelSpan.className = 'gs-select-trigger-label';
      trigger.appendChild(labelSpan);

      const chevron = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      chevron.setAttribute('class', 'gs-select-chevron');
      chevron.setAttribute('width', '16');
      chevron.setAttribute('height', '16');
      chevron.setAttribute('viewBox', '0 0 24 24');
      chevron.setAttribute('fill', 'none');
      chevron.setAttribute('stroke', 'currentColor');
      chevron.setAttribute('stroke-width', '2.2');
      chevron.setAttribute('stroke-linecap', 'round');
      chevron.setAttribute('stroke-linejoin', 'round');
      chevron.setAttribute('aria-hidden', 'true');
      chevron.innerHTML = '<polyline points="6 9 12 15 18 9"></polyline>';
      trigger.appendChild(chevron);

      wrap.appendChild(trigger);
      selectEl._gsTriggerBtn = trigger;
      selectEl._gsLabelSpan = labelSpan;

      syncTriggerLabel(selectEl);

      // Sync trigger whenever programmatic selectEl.value = '...' runs
      const protoDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
      if (protoDesc && protoDesc.get && protoDesc.set && !Object.getOwnPropertyDescriptor(selectEl, 'value')) {
        Object.defineProperty(selectEl, 'value', {
          configurable: true,
          get() {
            return protoDesc.get.call(this);
          },
          set(val) {
            protoDesc.set.call(this, val);
            syncTriggerLabel(this);
          }
        });
      }

      const optObserver = new MutationObserver(() => {
        syncTriggerLabel(selectEl);
        if (activeSelectEl === selectEl && activePortalMenu) {
          renderPortalOptions(selectEl, trigger);
        }
      });
      optObserver.observe(selectEl, { childList: true, subtree: true, characterData: true, attributes: true });

      selectEl.addEventListener('change', () => syncTriggerLabel(selectEl));
      if (selectEl.form) {
        selectEl.form.addEventListener('reset', () => setTimeout(() => syncTriggerLabel(selectEl), 0));
      }

      trigger.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openPortalForSelect(selectEl, trigger);
      });

      trigger.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === ' ' || e.key === 'Enter') {
          if (!activePortalMenu || activeSelectEl !== selectEl) {
            e.preventDefault();
            openPortalForSelect(selectEl, trigger);
            return;
          }
        }
      });
    }

    function enhanceAllSelects(root = document) {
      if (!root || !root.querySelectorAll) return;
      root.querySelectorAll('select.form-control').forEach(enhanceSelect);
    }

    document.addEventListener('pointerdown', (e) => {
      if (!activePortalMenu) return;
      if (activePortalMenu.contains(e.target)) return;
      if (activeTriggerBtn && activeTriggerBtn.contains(e.target)) return;
      closeActivePortal(false);
    }, true);

    document.addEventListener('keydown', (e) => {
      if (!activePortalMenu || !activeSelectEl) return;
      const optionBtns = Array.from(activePortalMenu.querySelectorAll('.gs-select-option:not(:disabled)'));
      if (e.key === 'Escape' || e.key === 'Tab') {
        closeActivePortal(e.key === 'Escape');
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (optionBtns.length === 0) return;
        focusedOptionIdx = (focusedOptionIdx + 1) % optionBtns.length;
        optionBtns.forEach((b, i) => b.classList.toggle('is-focused', i === focusedOptionIdx));
        optionBtns[focusedOptionIdx].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (optionBtns.length === 0) return;
        focusedOptionIdx = (focusedOptionIdx - 1 + optionBtns.length) % optionBtns.length;
        optionBtns.forEach((b, i) => b.classList.toggle('is-focused', i === focusedOptionIdx));
        optionBtns[focusedOptionIdx].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (optionBtns[focusedOptionIdx]) {
          optionBtns[focusedOptionIdx].click();
        }
      }
    }, true);

    window.addEventListener('resize', () => {
      if (activePortalMenu) closeActivePortal(false);
    });
    window.addEventListener('scroll', (e) => {
      if (!activePortalMenu) return;
      if (e && e.target && activePortalMenu.contains(e.target)) return;
      closeActivePortal(false);
    }, true);

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => enhanceAllSelects(document));
    } else {
      enhanceAllSelects(document);
    }

    const bodyObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node && node.nodeType === 1) {
            if (node.tagName === 'SELECT') enhanceSelect(node);
            else if (node.querySelectorAll) enhanceAllSelects(node);
          }
        }
      }
    });
    if (document.body) {
      bodyObserver.observe(document.body, { childList: true, subtree: true });
    } else {
      document.addEventListener('DOMContentLoaded', () => {
        if (document.body) bodyObserver.observe(document.body, { childList: true, subtree: true });
      });
    }

    window.refreshCustomSelects = enhanceAllSelects;
  })();
})();
