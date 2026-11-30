(() => {
  'use strict';

  const handle = document.querySelector('#wechat-id');
  const button = document.querySelector('#copy-wechat');
  const status = document.querySelector('#wechat-status');
  const language = window.SiteLanguage;
  let result = '';

  function showStatus() {
    if (result === 'copied') status.textContent = language.pick('微信号已复制。', 'WeChat ID copied.');
    else if (result === 'manual') status.textContent = language.pick('请手动复制微信号。', 'Copy the WeChat ID manually.');
    else status.textContent = '';
  }

  function tryLocalCopy(value) {
    const field = document.createElement('textarea');
    field.value = value;
    field.readOnly = true;
    field.style.cssText = 'position:fixed;inset:0 auto auto 0;opacity:0;pointer-events:none';
    document.body.append(field);
    field.select();
    try { return document.execCommand('copy'); }
    catch { return false; }
    finally {
      field.remove();
      button.focus({ preventScroll: true });
    }
  }

  button.addEventListener('click', async () => {
    const value = handle.textContent.trim();
    result = '';
    showStatus();
    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(value);
        copied = true;
      } catch { /* Continue with the local-file copy path. */ }
    }
    if (!copied) copied = tryLocalCopy(value);
    result = copied ? 'copied' : 'manual';
    showStatus();
    if (!copied) {
      const selection = window.getSelection();
      if (!selection) return;
      const range = document.createRange();
      range.selectNodeContents(handle);
      selection.removeAllRanges();
      selection.addRange(range);
    }
  });

  language.onChange(showStatus);
})();
