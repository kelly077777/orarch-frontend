if (typeof window !== 'undefined' && !window.askConfirm) {
  var FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  var make = function (tag, css, text) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text) n.textContent = text;
    return n;
  };

  window.askConfirm = function (message) {
    return new Promise(function (resolve) {
      var text = String(message == null ? '' : message);
      var q = text.indexOf('?');
      var title = q >= 0 ? text.slice(0, q + 1) : text;
      var body = q >= 0 ? text.slice(q + 1).trim() : '';
      var lower = text.toLowerCase();
      var isDelete = /delete/.test(lower);
      var isRemove = /remove/.test(lower);
      var isArchive = /archive/.test(lower);
      var danger = isDelete || isRemove;
      var label = isDelete ? 'Delete' : isRemove ? 'Remove' : isArchive ? 'Archive' : 'Confirm';
      var color = danger ? '#dc2626' : isArchive ? '#d97706' : '#2563eb';
      var tint = danger ? '#fee2e2' : isArchive ? '#fef3c7' : '#dbeafe';
      var icon = danger
        ? '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>'
        : '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';

      var overlay = make('div', 'position:fixed;inset:0;background:rgba(15,23,42,0.45);display:flex;align-items:center;justify-content:center;z-index:5000;padding:16px;font-family:' + FONT);
      var card = make('div', 'background:#fff;border-radius:14px;width:100%;max-width:400px;padding:24px 24px 20px;box-shadow:0 20px 50px rgba(0,0,0,0.25)');
      card.setAttribute('role', 'alertdialog');
      card.setAttribute('aria-modal', 'true');
      var badge = make('div', 'width:44px;height:44px;border-radius:50%;background:' + tint + ';display:flex;align-items:center;justify-content:center;margin-bottom:14px');
      badge.innerHTML = icon;
      card.appendChild(badge);
      card.appendChild(make('div', 'font-size:17px;font-weight:700;color:#0f172a;margin-bottom:6px;word-break:break-word', title));
      if (body) card.appendChild(make('div', 'font-size:14px;color:#475569;line-height:1.5', body));
      var row = make('div', 'display:flex;justify-content:flex-end;gap:10px;margin-top:22px');
      var cancel = make('button', 'padding:8px 16px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#334155;font-size:13px;font-weight:600;cursor:pointer', 'Cancel');
      var ok = make('button', 'padding:8px 16px;border-radius:8px;border:none;background:' + color + ';color:#fff;font-size:13px;font-weight:600;cursor:pointer', label);
      row.appendChild(cancel);
      row.appendChild(ok);
      card.appendChild(row);
      overlay.appendChild(card);

      var done = function (value) {
        document.removeEventListener('keydown', onKey, true);
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        resolve(value);
      };
      var onKey = function (e) {
        if (e.key === 'Escape') { e.preventDefault(); done(false); }
      };
      cancel.onclick = function () { done(false); };
      ok.onclick = function () { done(true); };
      overlay.onclick = function () { done(false); };
      card.onclick = function (e) { e.stopPropagation(); };
      document.addEventListener('keydown', onKey, true);
      document.body.appendChild(overlay);
      cancel.focus();
    });
  };

  window.notify = function (message, kind) {
    var text = String(message == null ? '' : message);
    var type = kind || (/fail|could not|couldn't|error|cannot|can't|invalid|wrong|unable|denied|not allowed|too many|required/i.test(text) ? 'error' : 'info');
    var color = type === 'error' ? '#dc2626' : type === 'success' ? '#16a34a' : '#2563eb';
    var stack = document.getElementById('orarch-toasts');
    if (!stack) {
      stack = make('div', 'position:fixed;top:16px;right:16px;z-index:6000;display:flex;flex-direction:column;gap:10px;max-width:360px;font-family:' + FONT);
      stack.id = 'orarch-toasts';
      document.body.appendChild(stack);
    }
    var toast = make('div', 'background:#fff;border-radius:10px;border-left:4px solid ' + color + ';box-shadow:0 8px 24px rgba(0,0,0,0.18);padding:12px 14px;font-size:13px;color:#0f172a;line-height:1.45;cursor:pointer;word-break:break-word', text);
    var close = function () { if (toast.parentNode) toast.parentNode.removeChild(toast); };
    toast.onclick = close;
    stack.appendChild(toast);
    setTimeout(close, type === 'error' ? 6500 : 4000);
  };
}
