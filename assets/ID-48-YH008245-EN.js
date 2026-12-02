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


/* 购物车交互：加购 loading、飞入购物车、购物车数量及抽屉实时同步 */
(() => {
  const root = document.querySelector('#root.sp-winter-boots');
  const section = document.getElementById('shopping');
  if (!root || !section || root.dataset.cartInteractionReady === 'true') return;
  root.dataset.cartInteractionReady = 'true';

  const qty = section.querySelector('[name="quantity"]');
  const error = section.querySelector('.sp-winter-product__error');
  const variants = Array.isArray(window.product) ? window.product : [];
  const inventory = window.spInventory || {};
  const drawer = document.querySelector('[data-sp-page-cart-drawer]');
  const cartItems = drawer?.querySelector('[data-sp-page-cart-items]');
  const emptyState = drawer?.querySelector('[data-sp-cart-empty]');
  const footer = drawer?.querySelector('[data-sp-cart-footer]');
  const totalEl = drawer?.querySelector('[data-sp-page-cart-total]');
  const base = window.Shopify?.routes?.root || '/';
  let busy = false;
  let cartCount = Number(document.querySelector('.js-cardNum')?.textContent) || 0;

  const selected = () => {
    const groups = [...section.querySelectorAll('.js-opt-group')];
    if (!groups.length) {
      const id = window.spSelectedVariantId || new URL(window.location.href).searchParams.get('variant');
      return variants.find(v => String(v.id) === String(id)) || variants.find(v => v.available) || variants[0];
    }
    const values = groups.map(g => g.querySelector('.js-option.active')?.dataset.val);
    if (values.some(v => !v)) return null;
    return variants.find(v => Array.isArray(v.options) && v.options.every((value, i) => String(value) === String(values[i]))) || null;
  };

  const normalize = () => {
    if (!qty) return 1;
    const variant = selected();
    const stock = variant && inventory[variant.id];
    const max = typeof stock === 'number' && stock > 0 ? stock : 999;
    qty.max = String(max);
    qty.value = String(Math.min(max, Math.max(1, Math.floor(Number(qty.value) || 1))));
    return Number(qty.value);
  };

  const formatMoney = (cents) => {
    const value = Number(cents) || 0;
    if (window.Shopify && typeof window.Shopify.formatMoney === 'function') {
      return window.Shopify.formatMoney(value, window.shopMoneyFormat || '${{amount}}');
    }
    const currency = window.spCurrencyCode || 'EUR';
    try {
      return new Intl.NumberFormat(document.documentElement.lang || 'en', { style: 'currency', currency }).format(value / 100);
    } catch (_) {
      return (value / 100).toFixed(2);
    }
  };

  const renderCount = (count) => {
    cartCount = Math.max(0, Number(count) || 0);
    window.cartCount = cartCount;
    document.querySelectorAll('.js-cardNum').forEach(el => {
      el.textContent = String(cartCount);
      el.classList.toggle('sp-gray', cartCount < 1);
      el.setAttribute('aria-label', `${cartCount} items in cart`);
    });
  };

  const showToast = (message, isError = false) => {
    let toast = document.querySelector('[data-sp-add-cart-toast]');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'sp-shop-toast';
      toast.dataset.spAddCartToast = '';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.toggle('is-error', isError);
    toast.classList.toggle('is-success', !isError);
    toast.classList.add('is-visible');
    window.clearTimeout(toast._hideTimer);
    toast._hideTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2600);
  };

  const setButtonLoading = (button, loading) => {
    if (!button) return;
    button.classList.toggle('is-loading', loading);
    button.disabled = loading;
    if (loading) {
      button.setAttribute('aria-busy', 'true');
      button.dataset.originalText = button.dataset.originalText || button.textContent.trim();
    } else {
      button.removeAttribute('aria-busy');
    }
  };

  const animateToCart = () => {
    const image = root.querySelector('[data-sp-product-gallery] .js-product-slide.is-active img, [data-sp-pc-gallery] .js-pc-main-image');
    const target = document.querySelector('#root .sp-winter-header__actions .sph__cart');
    if (!image || !target || typeof image.getBoundingClientRect !== 'function') return;
    const from = image.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const flyer = image.cloneNode(true);
    flyer.removeAttribute('id');
    flyer.className = 'js-cart-flyer';
    Object.assign(flyer.style, {
      position: 'fixed', zIndex: '10020', top: `${from.top}px`, left: `${from.left}px`,
      width: `${Math.min(from.width, 150)}px`, height: `${Math.min(from.height, 150)}px`,
      objectFit: 'contain', borderRadius: '12px', pointerEvents: 'none'
    });
    document.body.appendChild(flyer);
    const animation = flyer.animate([
      { top: `${from.top}px`, left: `${from.left}px`, width: `${Math.min(from.width, 150)}px`, height: `${Math.min(from.height, 150)}px`, opacity: 1, transform: 'scale(1)' },
      { top: `${to.top + to.height / 2 - 16}px`, left: `${to.left + to.width / 2 - 16}px`, width: '32px', height: '32px', opacity: .25, transform: 'scale(.35)' }
    ], { duration: 560, easing: 'cubic-bezier(.22,.7,.2,1)' });
    animation.onfinish = () => flyer.remove();
    animation.oncancel = () => flyer.remove();
  };

  const openDrawer = () => {
    if (!drawer) return;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('sp-page-cart-open');
  };

  const closeDrawer = () => {
    if (!drawer) return;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('sp-page-cart-open');
  };

  const createCartItem = (item, index) => {
    const article = document.createElement('article');
    article.className = 'sp-cart-drawer__item js-cart-drawer__item';
    article.dataset.line = String(index + 1);
    const imageWrap = document.createElement('div');
    imageWrap.className = 'sp-cart-drawer__image-wrap';
    const image = document.createElement('img');
    image.className = 'sp-cart-drawer__image';
    image.src = item.image || '';
    image.alt = item.product_title || item.title || '';
    image.loading = 'lazy';
    imageWrap.appendChild(image);
    const loader = document.createElement('span');
    loader.className = 'sp-cart-drawer__item-loader';
    loader.setAttribute('aria-hidden', 'true');
    imageWrap.appendChild(loader);
    article.appendChild(imageWrap);

    const main = document.createElement('div');
    main.className = 'sp-cart-drawer__item-main';
    const title = document.createElement('p');
    title.className = 'sp-cart-drawer__item-title';
    title.textContent = item.product_title || item.title || '';
    main.appendChild(title);
    const variant = document.createElement('p');
    variant.className = 'sp-cart-drawer__variant';
    variant.textContent = item.variant_title && item.variant_title !== 'Default Title' ? item.variant_title : '';
    main.appendChild(variant);

    const bottom = document.createElement('div');
    bottom.className = 'sp-cart-drawer__item-bottom';
    const controls = document.createElement('div');
    controls.className = 'sp-cart-drawer__item-controls';
    const quantity = document.createElement('div');
    quantity.className = 'sp-cart-drawer__qty js-cart-drawer__qty';
    const minus = document.createElement('button');
    minus.type = 'button'; minus.className = 'js-drawer-qty-minus'; minus.setAttribute('aria-label', 'Decrease quantity'); minus.textContent = '−';
    const number = document.createElement('span'); number.textContent = String(item.quantity);
    const plus = document.createElement('button');
    plus.type = 'button'; plus.className = 'js-drawer-qty-plus'; plus.setAttribute('aria-label', 'Increase quantity'); plus.textContent = '+';
    quantity.append(minus, number, plus);
    const remove = document.createElement('button');
    remove.type = 'button'; remove.className = 'sp-cart-drawer__remove js-cart-drawer__remove'; remove.setAttribute('aria-label', 'Remove item');
    remove.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/></svg>';
    controls.append(quantity, remove);

    const prices = document.createElement('div'); prices.className = 'sp-cart-drawer__price-group';
    const price = document.createElement('span'); price.className = 'sp-cart-drawer__price';
    price.textContent = formatMoney(item.final_line_price ?? item.line_price ?? ((item.final_price || item.price || 0) * item.quantity));
    prices.appendChild(price);
    const compare = Number(item.original_line_price || 0);
    const selling = Number(item.final_line_price ?? item.line_price ?? 0);
    if (compare > selling) {
      const compareEl = document.createElement('span'); compareEl.className = 'sp-cart-drawer__compare-price';
      compareEl.textContent = formatMoney(compare); prices.appendChild(compareEl);
    }
    bottom.append(controls, prices);
    main.appendChild(bottom);
    article.append(main);
    return article;
  };

  const renderCart = (cart) => {
    if (!cart) return;
    renderCount(cart.item_count);
    if (cartItems) {
      cartItems.querySelectorAll('.sp-cart-drawer__item').forEach(el => el.remove());
      (cart.items || []).forEach((item, index) => cartItems.appendChild(createCartItem(item, index)));
    }
    if (emptyState) emptyState.classList.toggle('is-visible', !cart.items || cart.items.length === 0);
    if (footer) footer.hidden = !cart.items || cart.items.length === 0;
    if (totalEl) totalEl.textContent = formatMoney(cart.total_price || 0);
  };

  const refreshCart = async () => {
    const response = await fetch(base + 'cart.js', { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
    const cart = await response.json();
    if (!response.ok) throw new Error(cart.description || 'Could not refresh cart.');
    renderCart(cart);
    return cart;
  };

  const update = () => {
    section.querySelectorAll('.js-opt-group').forEach(group => {
      const label = section.querySelector(`[data-sp-option-current="${group.dataset.optionIndex}"]`);
      const activeOption = group.querySelector('.js-option.active');
      if (label) label.textContent = activeOption?.dataset.displayVal || activeOption?.dataset.val || '';
    });
    const groups = [...section.querySelectorAll('.js-opt-group')];
    const values = groups.map(group => group.querySelector('.js-option.active')?.dataset.val);
    const sizes = groups[1];
    if (sizes) sizes.querySelectorAll('.js-option').forEach(button => {
      const candidate = variants.find(v => v.options.every((value, i) => value === (i === 1 ? button.dataset.val : values[i])));
      const stock = candidate && inventory[candidate.id];
      if (candidate?.available && typeof stock === 'number' && stock > 0 && stock <= 2) button.dataset.spLowStock = `Only ${stock}`;
      else delete button.dataset.spLowStock;
    });
    normalize();
  };

  section.addEventListener('click', async (event) => {
    const step = event.target.closest('[data-sp-qty-step]');
    if (step) {
      event.preventDefault();
      qty.value = normalize() + Number(step.dataset.spQtyStep);
      normalize();
      return;
    }
    const button = event.target.closest('.js-buy-now, .js-add-cart');
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (busy) return;

    const variant = selected();
    if (error) error.hidden = true;
    if (!variant || !variant.id || !variant.available) {
      if (error) { error.textContent = 'Please select an available option.'; error.hidden = false; }
      return;
    }

    busy = true;
    setButtonLoading(button, true);
    const quantity = normalize();
    try {
      const response = await fetch(base + 'cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ items: [{ id: Number(variant.id), quantity }] })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.description || result.message || 'Unable to add this item to your cart.');

      if (button.classList.contains('js-buy-now')) {
        window.location.assign(base + 'checkout');
        return;
      }

      renderCount(cartCount + quantity);
      animateToCart();
      await refreshCart();
      button.classList.add('is-added');
      const original = button.dataset.originalText || button.textContent.trim();
      button.textContent = 'ADDED ✓';
      showToast('Added to cart successfully!');
      openDrawer();
      window.setTimeout(() => {
        button.textContent = original;
        button.classList.remove('is-added');
      }, 1500);
    } catch (err) {
      showToast(err.message || 'Please try again.', true);
      if (error) { error.textContent = err.message || 'Please try again.'; error.hidden = false; }
      try { await refreshCart(); } catch (_) {}
    } finally {
      busy = false;
      setButtonLoading(button, false);
    }
  }, true);

  document.addEventListener('click', (event) => {
    if (event.target.closest('#root .js-cart')) {
      event.preventDefault();
      refreshCart().catch(() => {});
      openDrawer();
      return;
    }
    if (event.target.closest('[data-sp-page-cart-close], [data-sp-drawer-close], [data-sp-drawer-overlay]')) {
      event.preventDefault();
      closeDrawer();
      return;
    }
    const lineButton = event.target.closest('.js-drawer-qty-minus, .js-drawer-qty-plus, .js-cart-drawer__remove');
    if (!lineButton || !drawer?.contains(lineButton)) return;
    event.preventDefault();
    const item = lineButton.closest('.js-cart-drawer__item');
    if (!item || item.classList.contains('is-loading')) return;
    const line = Number(item.dataset.line);
    const current = Number(item.querySelector('.js-cart-drawer__qty span')?.textContent) || 1;
    const next = lineButton.classList.contains('js-cart-drawer__remove') ? 0 :
      current + (lineButton.classList.contains('js-drawer-qty-plus') ? 1 : -1);
    item.classList.add('is-loading');
    fetch(base + 'cart/change.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ line, quantity: Math.max(0, next) })
    }).then(async response => {
      const cart = await response.json();
      if (!response.ok) throw new Error(cart.description || 'Could not update cart.');
      renderCart(cart);
    }).catch(err => showToast(err.message || 'Could not update cart.', true))
      .finally(() => item.classList.remove('is-loading'));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeDrawer();
  });

  qty?.addEventListener('change', normalize);
  section.addEventListener('click', event => {
    if (event.target.closest('.js-option')) window.setTimeout(update, 0);
  });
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
