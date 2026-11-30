/* 公告栏倒计时 */
(function () {
  var bar = document.querySelector('#root [data-sp-announcement]');
  if (!bar || bar.dataset.timerReady) return;
  bar.dataset.timerReady = 'true';
  var duration = 3 * 60 * 60 * 1000;
  
  var key = 'sp-winter-announcement-deadline:v2:' + location.pathname;
  var deadline = Date.now() + duration;
  try {
    var saved = Number(localStorage.getItem(key));
    if (Number.isFinite(saved) && saved > 0) deadline = saved;
    else localStorage.setItem(key, String(deadline));
  } catch (e) {  }
  var fields = {};
  bar.querySelectorAll('[data-sp-time]').forEach(function (el) { fields[el.dataset.spTime] = el; });
  var timer;
  function update() {
    var left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    var values = { days: Math.floor(left / 86400), hours: Math.floor(left / 3600) % 24,
      minutes: Math.floor(left / 60) % 60, seconds: left % 60 };
    Object.keys(values).forEach(function (name) {
      var value = String(values[name]).padStart(2, '0');
      if (fields[name].textContent !== value) fields[name].textContent = value;
    });
    if (!left) {
      clearInterval(timer);
      bar.dataset.timerExpired = 'true';
      // 保留折扣展示与原有绑定，倒计时到期仅停止计时。
    }
  }
  timer = setInterval(update, 1000);
  update();
  window.addEventListener('pageshow', update);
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



/* 足部问题切换 */
(() => {
  function initFootProblems() {
    const root = document.querySelector('#root [data-sp-foot-problems]');

    if (!root || root.dataset.footTabsReady === 'true') return;

    const tabs = [...root.querySelectorAll('[data-foot-index]')];
    const panels = [...root.querySelectorAll('[data-foot-panel]')];
    const card = root.querySelector('.sp-winter-foot-problems__card');

    if (!tabs.length || !panels.length) return;

    root.dataset.footTabsReady = 'true';

    let current = Math.max(
      0,
      tabs.findIndex(tab => tab.getAttribute('aria-pressed') === 'true')
    );

    function select(index) {
      const next = (index + panels.length) % panels.length;
      if (next === current) return;

      current = next;

      tabs.forEach((tab, i) => {
        tab.setAttribute('aria-pressed', String(i === current));
      });

      panels.forEach((panel, i) => {
        panel.hidden = i !== current;
      });

      const panel = panels[current];

      panel.querySelectorAll('img[data-src]').forEach(img => {
        img.src = img.dataset.src;
        img.removeAttribute('data-src');
      });

      panel.querySelectorAll('img[data-srcset]').forEach(img => {
        img.srcset = img.dataset.srcset;
        img.removeAttribute('data-srcset');
      });

      if (
        card &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
        typeof card.animate === 'function'
      ) {
        card.animate(
          [
            { opacity: 0.6, transform: 'translateX(24px)' },
            { opacity: 1, transform: 'translateX(0)' }
          ],
          {
            duration: 350,
            easing: 'ease-out'
          }
        );
      }
    }

    root.addEventListener('click', event => {
      const tab = event.target.closest('[data-foot-index]');
      if (!tab || !root.contains(tab)) return;

      event.preventDefault();
      select(Number(tab.dataset.footIndex));
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFootProblems, {
      once: true
    });
  } else {
    initFootProblems();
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
    section.querySelectorAll('.js-opt-group').forEach(g => { const label = section.querySelector(`[data-sp-option-current="${g.dataset.optionIndex}"]`); if (label) label.textContent = g.querySelector('.js-option.active')?.dataset.val || ''; });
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

/* 常见问题交互 */
(() => {
  const faq = document.querySelector('#faq .sp-faq__list');
  if (!faq || faq.dataset.accordionReady) return;
  faq.dataset.accordionReady = 'true';
  faq.addEventListener('click', (event) => {
    const summary = event.target.closest('.sp-faq__question');
    if (!summary) return;
    const item = summary.closest('.sp-faq__item');
    if (!item) return;
    event.preventDefault();
    const answer = item.querySelector('.sp-faq__answer');
    const isOpen = item.hasAttribute('open');
    faq.querySelectorAll('.sp-faq__item[open]').forEach((openItem) => {
      if (openItem !== item) {
        openItem.classList.remove('is-visible');
        openItem.querySelector('.sp-faq__answer').style.maxHeight = '0px';
        setTimeout(() => openItem.removeAttribute('open'), 280);
      }
    });
    if (isOpen) {
      item.classList.remove('is-visible');
      answer.style.maxHeight = '0px';
      setTimeout(() => item.removeAttribute('open'), 280);
      return;
    }
    item.setAttribute('open', '');
    item.classList.add('is-visible');
    answer.style.maxHeight = `${answer.scrollHeight}px`;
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


/* 回到顶部按钮交互：独立于 page-shopping.js，保留原文件不变。 */
(function () {
  var button = document.querySelector('.sp-to-top');
  if (!button || button.dataset.backToTopReady === 'true') return;
  button.dataset.backToTopReady = 'true';

  var threshold = 420;
  var ticking = false;
  function update() {
    ticking = false;
    var top = window.pageYOffset || document.documentElement.scrollTop || 0;
    button.classList.toggle('is-visible', top > threshold);
  }
  function requestUpdate() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  }

  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate, { passive: true });
  button.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  update();
})();



/* Desktop product thumbnail strip arrows */
(function () {
  var root = document.querySelector('#root.sp-winter-boots');
  if (!root) return;
  var thumbs = root.querySelector('[data-sp-product-thumbs]');
  if (!thumbs || thumbs.dataset.thumbArrowsReady === 'true') return;
  var wrapper = thumbs.querySelector('.swiper-wrapper');
  var prev = thumbs.querySelector('[data-sp-thumbs-prev]');
  var next = thumbs.querySelector('[data-sp-thumbs-next]');
  if (!wrapper || !prev || !next) return;
  thumbs.dataset.thumbArrowsReady = 'true';

  var offset = 0;
  var step = 0;

  function measure() {
    var firstSlide = wrapper.querySelector('.swiper-slide');
    step = firstSlide ? firstSlide.getBoundingClientRect().width + 8 : 84;
    update();
  }

  function maxOffset() {
    return Math.max(0, wrapper.scrollWidth - thumbs.clientWidth);
  }

  function update() {
    var max = maxOffset();
    offset = Math.max(0, Math.min(offset, max));
    wrapper.style.transform = 'translate3d(' + (-offset) + 'px, 0, 0)';
    prev.disabled = offset <= 0;
    next.disabled = offset >= max - 1;
    prev.setAttribute('aria-disabled', String(prev.disabled));
    next.setAttribute('aria-disabled', String(next.disabled));
  }

  prev.addEventListener('click', function () {
    offset -= step * 3;
    update();
  });

  next.addEventListener('click', function () {
    offset += step * 3;
    update();
  });

  window.addEventListener('resize', measure, { passive: true });
  measure();
  if ('ResizeObserver' in window) {
    new ResizeObserver(measure).observe(thumbs);
  }
})();
