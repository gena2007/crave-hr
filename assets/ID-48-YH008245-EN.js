/* 公告栏倒计时：时长从 Liquid 的 data-countdown-hours 读取 */
(function () {
  var bar = document.querySelector('#root [data-sp-announcement]');
  if (!bar || bar.dataset.timerReady === 'true') return;

  var countdownHours = Number(bar.dataset.countdownHours);
  if (!Number.isFinite(countdownHours) || countdownHours <= 0) return;

  var remaining = Math.floor(countdownHours * 60 * 60);

  var fields = {};
  bar.querySelectorAll('[data-sp-time]').forEach(function (el) {
    fields[el.dataset.spTime] = el;
  });

  bar.dataset.timerReady = 'true';
  var timer = null;

  function update() {
    var values = {
      days: Math.floor(remaining / 86400),
      hours: Math.floor(remaining / 3600) % 24,
      minutes: Math.floor(remaining / 60) % 60,
      seconds: remaining % 60
    };

    Object.keys(values).forEach(function (name) {
      if (!fields[name]) return;
      fields[name].textContent = String(values[name]).padStart(2, '0');
    });

    if (remaining > 0) {
      remaining -= 1;
    } else {
      window.clearInterval(timer);
      timer = null;
      bar.dataset.timerExpired = 'true';
    }
  }

  update();
  timer = window.setInterval(update, 1000);
})();


/* 顶部导航交互 */
(function () {
  var header = document.querySelector('#root .sp-winter-header');
  if (!header) return;
  var toggle = header.querySelector('.sp-winter-header__toggle');
  var menu = header.querySelector('.sp-winter-header__nav');
  var mobile = window.matchMedia('(max-width: 768px)');
  function setOpen(open) {
    header.classList.toggle('is-menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  toggle.addEventListener('click', function () {
    setOpen(toggle.getAttribute('aria-expanded') !== 'true');
  });
  menu.addEventListener('click', function (event) {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('click', function (event) {
    if (!header.contains(event.target) && toggle.getAttribute('aria-expanded') === 'true') setOpen(false);
  });
  header.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false); toggle.focus();
    }
  });
  function onResize(event) { if (!event.matches) setOpen(false); }
  if (mobile.addEventListener) mobile.addEventListener('change', onResize);
  else if (mobile.addListener) mobile.addListener(onResize);
})();



/* 足部问题切换：事件委托，兼容 Shopify 延迟加载 */
(function () {
  function getContext(tab) {
    var root = tab.closest('[data-sp-foot-problems]');
    if (!root) return null;

    var tabs = Array.prototype.slice.call(root.querySelectorAll('[data-foot-index]'));
    var panels = Array.prototype.slice.call(root.querySelectorAll('[data-foot-panel]'));
    if (!tabs.length || !panels.length) return null;

    return {
      root: root,
      tabs: tabs,
      panels: panels,
      card: root.querySelector('.sp-winter-foot-problems__card')
    };
  }

  function activate(context, index, animate) {
    var count = Math.min(context.tabs.length, context.panels.length);
    if (!count) return;

    var next = ((index % count) + count) % count;
    var previous = context.tabs.findIndex(function (tab) {
      return tab.getAttribute('aria-pressed') === 'true' || tab.classList.contains('active');
    });
    if (previous < 0) previous = 0;

    context.tabs.forEach(function (tab, i) {
      var active = i === next;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-pressed', String(active));
      tab.setAttribute('aria-selected', String(active));
      tab.setAttribute('tabindex', active ? '0' : '-1');
    });

    context.panels.forEach(function (panel, i) {
      var active = i === next;
      panel.hidden = !active;
      panel.setAttribute('aria-hidden', String(!active));
    });

    var panel = context.panels[next];
    panel.querySelectorAll('img[data-src]').forEach(function (img) {
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
    });
    panel.querySelectorAll('img[data-srcset]').forEach(function (img) {
      img.srcset = img.dataset.srcset;
      img.removeAttribute('data-srcset');
    });

    if (!animate || previous === next || !context.card) return;

    var card = context.card;
    if (card._spFootAnimation) {
      card._spFootAnimation.cancel();
      card._spFootAnimation = null;
    }
    card.classList.remove('is-foot-sliding');

    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var offset = (next >= previous ? 1 : -1) * (window.innerWidth <= 768 ? 28 : 40);
    if (typeof card.animate === 'function') {
      card._spFootAnimation = card.animate([
        { transform: 'translateX(' + offset + 'px)', opacity: 0.55 },
        { transform: 'translateX(0)', opacity: 1 }
      ], {
        duration: 420,
        easing: 'cubic-bezier(.22,.61,.36,1)'
      });
    } else {
      card.style.setProperty('--sp-foot-offset', offset + 'px');
      void card.offsetWidth;
      card.classList.add('is-foot-sliding');
    }
  }

  function initialize(root) {
    if (!root || root.dataset.footProblemsInitialized === 'true') return;
    var firstTab = root.querySelector('[data-foot-index]');
    if (!firstTab) return;

    var context = getContext(firstTab);
    if (!context) return;

    root.dataset.footProblemsInitialized = 'true';
    var activeIndex = context.tabs.findIndex(function (tab) {
      return tab.getAttribute('aria-pressed') === 'true' || tab.classList.contains('active');
    });
    activate(context, activeIndex < 0 ? 0 : activeIndex, false);
  }

  function initializeAll() {
    document.querySelectorAll('#root [data-sp-foot-problems]').forEach(initialize);
  }

  document.addEventListener('click', function (event) {
    var tab = event.target.closest && event.target.closest('#root [data-sp-foot-problems] [data-foot-index]');
    if (tab) {
      var context = getContext(tab);
      if (!context) return;
      event.preventDefault();

      var index = Number(tab.getAttribute('data-foot-index'));
      if (Number.isInteger(index)) activate(context, index, true);
      return;
    }

    var arrow = event.target.closest && event.target.closest('#root [data-sp-foot-problems] [data-foot-step]');
    if (arrow) {
      var arrowContext = getContext(arrow);
      if (!arrowContext) return;
      event.preventDefault();

      var current = arrowContext.tabs.findIndex(function (item) {
        return item.getAttribute('aria-pressed') === 'true' || item.classList.contains('active');
      });
      var step = Number(arrow.getAttribute('data-foot-step')) || 1;
      activate(arrowContext, (current < 0 ? 0 : current) + step, true);
    }
  }, true);

  document.addEventListener('keydown', function (event) {
    var tab = event.target.closest && event.target.closest('#root [data-sp-foot-problems] [data-foot-index]');
    if (!tab) return;

    var context = getContext(tab);
    if (!context) return;

    var current = context.tabs.indexOf(tab);
    var next = current;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (current + 1) % context.tabs.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (current - 1 + context.tabs.length) % context.tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = context.tabs.length - 1;
    else return;

    event.preventDefault();
    activate(context, next, true);
    context.tabs[next].focus();
  }, true);

  function boot() {
    initializeAll();
    if (window.MutationObserver && !document.documentElement.dataset.footProblemsObserver) {
      document.documentElement.dataset.footProblemsObserver = 'true';
      var observer = new MutationObserver(initializeAll);
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();


/* 购物车交互 */
(() => {
  const section = document.getElementById('shopping');
  if (!section) return;
  const qty = section.querySelector('[name="quantity"]');
  const error = section.querySelector('.sp-winter-product__error');
  const buttons = [...section.querySelectorAll('.js-buy-now, .js-add-cart')];
  const variants = window.product || [];
  const inventory = window.spInventory || {};
  const selected = () => {
    const groups = [...section.querySelectorAll('.js-opt-group')];
    if (!groups.length) return variants.find(v => String(v.id) === String(window.spSelectedVariantId)) || variants[0];
    const values = groups.map(g => g.querySelector('.js-option.active')?.dataset.val);
    return variants.find(v => v.options.every((value, i) => value === values[i]));
  };
  const normalize = () => {
    const v = selected(); const stock = v && inventory[v.id];
    const max = typeof stock === 'number' && stock > 0 ? stock : 999;
    qty.max = max; qty.value = Math.min(max, Math.max(1, Math.floor(Number(qty.value) || 1)));
    return Number(qty.value);
  };
  const update = () => {
    section.querySelectorAll('.js-opt-group').forEach(g => { const label = section.querySelector(`[data-sp-option-current="${g.dataset.optionIndex}"]`); if (label) {
      const activeOption = g.querySelector('.js-option.active');
      label.textContent = activeOption?.dataset.displayVal || activeOption?.dataset.val || '';
    } });
    // 尺码低库存角标：依据当前颜色及其他选项对应的真实库存，不写死尺码。
    const groups = [...section.querySelectorAll('.js-opt-group')];
    const values = groups.map(g => g.querySelector('.js-option.active')?.dataset.val);
    const sizes = groups[1];
    if (sizes) sizes.querySelectorAll('.js-option').forEach(button => {
      const candidate = variants.find(v => v.options.every((value, i) => value === (i === 1 ? button.dataset.val : values[i])));
      const stock = candidate && inventory[candidate.id];
      if (candidate?.available && typeof stock === 'number' && stock > 0 && stock <= 2) button.dataset.spLowStock = `Only ${stock}`;
      else delete button.dataset.spLowStock;
    });
    // 营销库存文案为静态展示，不随变体更新；购买时仍校验真实库存。
    normalize();
  };
  let busy = false;
  section.addEventListener('click', async event => {
    const step = event.target.closest('[data-sp-qty-step]');
    if (step) { qty.value = normalize() + Number(step.dataset.spQtyStep); normalize(); return; }
    const button = event.target.closest('.js-buy-now, .js-add-cart');
    if (!button) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (busy) return;
    const variant = selected();
    error.hidden = true;
    if (!variant?.available) { error.textContent = 'Please select an available option.'; error.hidden = false; return; }
    busy = true; buttons.forEach(b => b.disabled = true);
    try {
      const base = window.Shopify?.routes?.root || '/';
      const response = await fetch(base + 'cart/add.js', {method:'POST', headers:{'Content-Type':'application/json','Accept':'application/json'}, body:JSON.stringify({items:[{id:variant.id,quantity:normalize()}]})});
      const data = await response.json();
      if (!response.ok) throw new Error(data.description || 'Unable to add to cart.');
      if (button.classList.contains('js-buy-now')) { window.location.assign(base + 'checkout'); return; }
      document.dispatchEvent(new CustomEvent('sp:product-cart-added'));
    } catch (err) { error.textContent = err.message || 'Please try again.'; error.hidden = false; }
    finally { busy = false; buttons.forEach(b => b.disabled = false); }
  }, true);
  qty.addEventListener('change', normalize);
  section.addEventListener('click', e => { if (e.target.closest('.js-option')) setTimeout(update, 0); });
  update();
})();

/* 常见问题交互：不使用 max-height，内容高度自然展开 */
(() => {
  const faq = document.querySelector('#faq .sp-faq__list');
  if (!faq || faq.dataset.accordionReady) return;
  faq.dataset.accordionReady = 'true';

  const closeItem = (item) => {
    if (!item || !item.hasAttribute('open')) return;
    if (item._faqCloseTimer) {
      window.clearTimeout(item._faqCloseTimer);
      item._faqCloseTimer = null;
    }
    item.classList.remove('is-visible');
    item._faqCloseTimer = window.setTimeout(() => {
      item.removeAttribute('open');
      item._faqCloseTimer = null;
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 210);
  };

  const openItem = (item) => {
    if (item._faqCloseTimer) {
      window.clearTimeout(item._faqCloseTimer);
      item._faqCloseTimer = null;
    }
    item.setAttribute('open', '');
    requestAnimationFrame(() => item.classList.add('is-visible'));
  };

  faq.addEventListener('click', (event) => {
    const summary = event.target.closest('.sp-faq__question');
    if (!summary) return;
    const item = summary.closest('.sp-faq__item');
    if (!item) return;
    event.preventDefault();

    const isOpen = item.hasAttribute('open') && item.classList.contains('is-visible');
    faq.querySelectorAll('.sp-faq__item[open]').forEach((openItem) => {
      if (openItem !== item) closeItem(openItem);
    });

    if (isOpen) closeItem(item);
    else openItem(item);
  });
})();


/* 图库交互 */
(() => {
    function initGallery() {
      const track = document.querySelector('#root.sp-winter-boots [data-sp-winter-gallery]');
      if (!track || track.dataset.galleryReady) return;
      track.dataset.galleryReady = 'true';

      const wrapper = track.querySelector('.swiper-wrapper');
      const slides = Array.from(wrapper.children);
      if (!slides.length) return;

      slides.forEach((slide) => {
        const clone = slide.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        wrapper.appendChild(clone);
      });

      const velocity = 50;
      let offset = 0;
      let last = 0;
      let rafId = null;
      let inViewport = false;
      let hovered = false;
      let dragging = false;
      let startX = 0;
      let startOffset = 0;

      let cachedHalf = 0;

      measureHalf();

      function measureHalf() {
        cachedHalf = wrapper.scrollWidth / 2;
      }

      function halfWidth() {
        return cachedHalf;
      }

      function wrapOffset() {
        const half = halfWidth();
        if (half <= 0) return;
        while (offset <= -half) offset += half;
        while (offset > 0) offset -= half;
      }

      function applyTransform() {
        wrapper.style.transform = 'translate3d(' + offset + 'px, 0, 0)';
      }

      function tick(now) {
        if (!last) last = now;
        const dt = Math.min((now - last) / 1000, 0.1);
        last = now;

        offset -= velocity * dt;
        wrapOffset();
        applyTransform();
        rafId = requestAnimationFrame(tick);
      }

      function start() {
        if (rafId !== null || !inViewport || document.hidden) return;
        last = 0;
        rafId = requestAnimationFrame(tick);
      }

      function stop() {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      }

      function updateAuto() {
        if (!inViewport || document.hidden || hovered || dragging) {
          stop();
        } else {
          start();
        }
      }

      track.addEventListener('pointerenter', () => {
        hovered = true;
        updateAuto();
      });
      track.addEventListener('pointerleave', () => {
        hovered = false;
        updateAuto();
      });

      track.addEventListener('pointerdown', (event) => {
        dragging = true;
        startX = event.clientX;
        startOffset = offset;
        if (track.setPointerCapture) {
          track.setPointerCapture(event.pointerId);
        }
        track.classList.add('is-dragging');
        updateAuto();
      });

      track.addEventListener('pointermove', (event) => {
        if (!dragging) return;
        offset = startOffset + (event.clientX - startX);
        wrapOffset();
        applyTransform();
      });

      function endDrag(event) {
        if (!dragging) return;
        dragging = false;
        if (track.hasPointerCapture && track.hasPointerCapture(event.pointerId)) {
          track.releasePointerCapture(event.pointerId);
        }
        track.classList.remove('is-dragging');
        updateAuto();
      }

      track.addEventListener('pointerup', endDrag);
      track.addEventListener('pointercancel', endDrag);

      let resizeRaf = null;
      window.addEventListener('resize', () => {
        if (resizeRaf) return;
        resizeRaf = requestAnimationFrame(() => {
          resizeRaf = null;
          measureHalf();
        });
      });

      // P2：进入视口启动，离开视口或切换后台立即停止。
      if ('IntersectionObserver' in window) {
        const visibilityObserver = new IntersectionObserver(([entry]) => {
          inViewport = entry.isIntersecting;
          if (inViewport) measureHalf();
          updateAuto();
        });
        visibilityObserver.observe(track);
      } else {
        const checkVisibility = () => {
          const rect = track.getBoundingClientRect();
          inViewport = rect.bottom > 0 && rect.top < window.innerHeight;
          updateAuto();
        };
        window.addEventListener('scroll', checkVisibility, { passive: true });
        window.addEventListener('resize', checkVisibility);
        checkVisibility();
      }
      document.addEventListener('visibilitychange', updateAuto);
    }

    function observeGallery() {
      const track = document.querySelector('#root.sp-winter-boots [data-sp-winter-gallery]');
      if (!track) return;
      if (!('IntersectionObserver' in window)) { initGallery(); return; }
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        initGallery();
      }, { rootMargin: '150px 0px' });
      observer.observe(track);
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', observeGallery, { once: true });
    } else {
      observeGallery();
    }
  })();

/* 统计进度条交互 */
(() => {
  const bars = document.querySelectorAll('#root.sp-winter-boots .sp-stats-progress__bar');
  if (!bars.length) return;
  const show = (bar) => bar.classList.add('is-visible');
  if (!('IntersectionObserver' in window)) { bars.forEach(show); return; }
  const observer = new IntersectionObserver((entries, current) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      show(entry.target);
      current.unobserve(entry.target);
    });
  }, { threshold: 0.25 });
  bars.forEach((bar) => observer.observe(bar));
})();


/* Back-to-top button: show after scrolling and return smoothly to page top. */
(function () {
  function initBackToTop() {
    var button = document.querySelector('button.sp-to-top');
    if (!button || button.dataset.spBackToTopReady === 'true') return;

    button.dataset.spBackToTopReady = 'true';

    function updateVisibility() {
      button.classList.toggle('is-visible', window.scrollY > 400);
    }

    button.addEventListener('click', function () {
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
      });
    });

    window.addEventListener('scroll', updateVisibility, { passive: true });
    window.addEventListener('pageshow', updateVisibility);
    updateVisibility();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBackToTop, { once: true });
  } else {
    initBackToTop();
  }
})();
