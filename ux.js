/* SERVIQ · 2026 refit: frequent-item quick keys, sample path, shortcuts, PWA */
(function () {
  'use strict';
  var S = window.SERVIQ;
  if (!S) return;
  var DAY = 86400000;

  function q(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function won(n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; }

  function store(name) {
    try {
      if (S.Data && typeof S.Data.active === 'function') return S.Data.active(name) || [];
      if (S.Data && typeof S.Data.list === 'function') return S.Data.list(name) || [];
    } catch (e) {}
    return [];
  }

  /* ---------- frequent items ---------- */
  function topSellers() {
    var orders = store('orders');
    var products = store('products').filter(function (p) { return p.active !== false; });
    if (!orders.length || !products.length) return [];
    var since = Date.now() - 30 * DAY;
    var by = {};
    orders.forEach(function (o) {
      var at = Number(o.at || o.createdAt || 0);
      if (at && at < since) return;
      (o.items || []).forEach(function (l) {
        if (!l || !l.productId) return;
        by[l.productId] = (by[l.productId] || 0) + (l.quantity || 0);
      });
    });
    var rows = Object.keys(by).map(function (id) {
      return { p: products.filter(function (p) { return p.id === id; })[0], n: by[id] };
    }).filter(function (r) { return r.p; });
    rows.sort(function (a, b) { return b.n - a.n; });
    if (!rows.length) {
      // no sales yet: surface the cheapest five so the grid is not a dead end
      rows = products.slice(0, 4).map(function (p) { return { p: p, n: 0 }; });
    }
    return rows.slice(0, 5);
  }

  function paintQuick() {
    var toolbar = q('.pos .toolbar');
    if (!toolbar) return;
    var rows = topSellers();
    if (!rows.length) return;
    var box = toolbar.querySelector('.svq');
    var html = '<span class="lbl">⚡ 자주 파는</span>' + rows.map(function (r) {
      return '<button type="button" data-a="pos.add" data-id="' + esc(r.p.id) + '" aria-label="' + esc(r.p.name) + ' 담기">' +
        '<em>' + (r.p.icon || '🛒') + '</em><span>' + esc(r.p.name) + '</span><span class="amt">' + won(r.p.price) + '</span></button>';
    }).join('');
    if (!box) {
      box = document.createElement('div');
      box.className = 'svq';
      var chips = toolbar.querySelector('.chips');
      if (chips) toolbar.insertBefore(box, chips);
      else toolbar.appendChild(box);
    }
    if (box.getAttribute('data-sig') !== rows.map(function (r) { return r.p.id + r.n; }).join(',')) {
      box.innerHTML = html;
      box.setAttribute('data-sig', rows.map(function (r) { return r.p.id + r.n; }).join(','));
    }
  }

  /* ---------- sample data shortcut in the empty POS ---------- */
  function paintSample() {
    var list = q('[data-region="pos-list"]');
    if (!list) return;
    var empty = list.querySelector('.empty');
    if (!empty || empty.querySelector('.sv-sample')) return;
    var hasProducts = store('products').length > 0;
    if (hasProducts) return;
    empty.insertAdjacentHTML('beforeend',
      '<button type="button" class="sv-sample" data-a="sample.add">🎬 샘플 데이터로 둘러보기</button>' +
      '<div class="sv-note">가상 상품·주문 46건이 생깁니다. 설정에서 한 번에 지울 수 있어요.</div>');
  }

  function enhance() {
    try { paintQuick(); paintSample(); } catch (e) { console.warn('ux', e); }
  }

  /* re-run after the app repaints any region */
  var pending = null;
  var obs = new MutationObserver(function () {
    if (pending) return;
    pending = setTimeout(function () { pending = null; enhance(); }, 160);
  });
  function startObserve() {
    var view = document.getElementById('view');
    if (!view) { setTimeout(startObserve, 300); return; }
    obs.observe(view, { childList: true, subtree: true });
    enhance();
  }
  startObserve();

  /* ---------- desktop shortcuts ---------- */
  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable) {
      if (e.key === 'Escape') e.target.blur();
      return;
    }
    if (e.key === '/') {
      var input = q('.pos [data-search="pos:q"]');
      if (input) { e.preventDefault(); input.focus(); input.select(); }
    } else if (e.key === 'F2') {
      var open = q('[data-a="cart.open"]');
      if (open) { e.preventDefault(); open.click(); }
    } else if (e.key === 'F1') {
      var first = q('.pos [data-a="pos.add"]');
      if (first) { e.preventDefault(); first.click(); }
    }
  });

  /* a quiet hint for desktop keyboards */
  function hint() {
    var bar = q('.pos [data-region="pos-list"]');
    if (!bar || q('.pos .kbdhint')) return;
    var h = document.createElement('div');
    h.className = 'kbdhint';
    h.innerHTML = '<kbd>/</kbd> 상품 검색 <kbd>F1</kbd> 첫 상품 담기 <kbd>F2</kbd> 결제 · 장바구니';
    var cartbar = q('.pos .cartbar');
    if (cartbar) cartbar.insertAdjacentElement('afterend', h);
    else bar.insertAdjacentElement('afterend', h);
  }
  var origEnhance = enhance;
  enhance = function () { origEnhance(); try { hint(); } catch (e) {} };

  /* ---------- PWA ---------- */
  function pwa() {
    var chip = document.createElement('div');
    chip.className = 'ux-chip';
    chip.innerHTML = '<span>오프라인 · 결제 기록은 이 기기에 저장됩니다</span>';
    document.body.appendChild(chip);
    function net() { chip.classList.toggle('offline', !navigator.onLine); chip.classList.toggle('on', !navigator.onLine); }
    window.addEventListener('online', net); window.addEventListener('offline', net); net();

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').then(function (reg) {
          function watch(w) {
            w.addEventListener('statechange', function () {
              if (w.state === 'installed' && navigator.serviceWorker.controller) {
                var t = document.getElementById('toasts');
                if (t) t.insertAdjacentHTML('beforeend', '<div class="toast">새 버전이 준비됐어요. 새로고침하면 적용됩니다.</div>');
              }
            });
          }
          if (reg.installing) watch(reg.installing);
          reg.addEventListener('updatefound', function () { if (reg.installing) watch(reg.installing); });
        }).catch(function (e) { console.warn('SW', e); });
      });
    }

    var deferred = null, btn = null;
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault(); deferred = e;
      if (btn) return;
      btn = document.createElement('button');
      btn.className = 'ux-install';
      btn.innerHTML = '⬇ 앱으로 설치';
      btn.addEventListener('click', function () {
        if (!deferred) return;
        deferred.prompt();
        deferred.userChoice.finally(function () { deferred = null; if (btn) { btn.remove(); btn = null; } });
      });
      document.body.appendChild(btn);
    });
    window.addEventListener('appinstalled', function () { if (btn) { btn.remove(); btn = null; } });
  }
  pwa();
})();
