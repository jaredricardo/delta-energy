/* Delta Energy — product buybox (homepage + product page).
   Product data comes from the JSON blob rendered by sections/product-buybox.liquid.
   Slot keys: "cherry" = product 1, "pine" = product 2 (they drive the CSS/WebGL faces). */
;(function () {
  if (window.DEBuybox) return
  var instances = new Map()

  function mobileScale () {
    var landscape = innerHeight < 520 && matchMedia('(orientation: landscape)').matches
    return Math.min(innerWidth, landscape ? 450 : 585) / 390
  }

  function formatMoney (cents, format) {
    if (typeof cents === 'string') cents = cents.replace('.', '')
    cents = parseInt(cents, 10) || 0
    format = format || '${{amount}}'
    function delimit (number, precision, thousands, decimal) {
      var parts = (number / 100).toFixed(precision).split('.')
      var whole = parts[0].replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1' + thousands)
      return whole + (parts[1] ? decimal + parts[1] : '')
    }
    return format.replace(/\{\{\s*(\w+)\s*\}\}/, function (match, key) {
      switch (key) {
        case 'amount_no_decimals': return delimit(cents, 0, ',', '.')
        case 'amount_with_comma_separator': return delimit(cents, 2, '.', ',')
        case 'amount_no_decimals_with_comma_separator': return delimit(cents, 0, '.', ',')
        case 'amount_with_apostrophe_separator': return delimit(cents, 2, "'", '.')
        case 'amount_with_space_separator': return delimit(cents, 2, ' ', ',')
        default: return delimit(cents, 2, ',', '.')
      }
    })
  }

  function optionNames (product) {
    return (product.options || []).map(function (o) { return typeof o === 'string' ? o : o.name })
  }
  function sizeIndex (product) {
    var names = optionNames(product)
    for (var i = 0; i < names.length; i++) {
      var n = String(names[i]).toLowerCase()
      if (n.indexOf('size') > -1 || n.indexOf('pack') > -1) return i
    }
    return 0
  }
  function sizeValues (product, index) {
    var values = []
    product.variants.forEach(function (v) {
      var value = v.options[index]
      if (values.indexOf(value) === -1) values.push(value)
    })
    return values
  }
  /* The 4-pack stays in Shopify (creator samples, existing Auto-ship orders) but is not sold on the site.
     Keep in step with hidden_size in product-buybox.liquid. */
  var HIDDEN_SIZE = /^4\s*-?\s*pack$/i
  function hideSizes (product) {
    var index = sizeIndex(product)
    var shown = product.variants.filter(function (v) { return !HIDDEN_SIZE.test(String(v.options[index]).trim()) })
    if (shown.length) product.variants = shown
    return product
  }
  function hasOnlyDefault (product) {
    return product.variants.length === 1 && /^default title$/i.test(product.variants[0].title)
  }

  function init (root) {
    var data = JSON.parse(root.querySelector('[data-buybox-json]').textContent)
    var slots = data.slots
    var keys = Object.keys(slots)
    var controller = new AbortController()
    var observers = []
    var animations = []
    var timers = []
    var cans = []
    var frame = 0
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    var flavor = root.dataset.flavor
    var quantity = 1
    var plan = data.plan || 'once'
    var selectedPlanId = null
    var busy = false
    var selected = {}
    keys.forEach(function (key) {
      var product = hideSizes(slots[key].product)
      selected[key] = product.variants.filter(function (v) { return v.id === slots[key].variantId })[0] ||
        product.variants.filter(function (v) { return v.available })[0] || product.variants[0]
    })

    function all (selector, scope) { return Array.from((scope || root).querySelectorAll(selector)) }
    function on (target, event, fn, options) {
      target.addEventListener(event, fn, Object.assign({ signal: controller.signal }, options))
    }
    function later (fn, delay) { timers.push(setTimeout(fn, delay)) }
    function animate (el, frames, options) {
      if (!reduce && el && el.animate) animations.push(el.animate(frames, options))
    }
    function product () { return slots[flavor].product }
    function variant () { return selected[flavor] }
    function allocations (v) {
      return (v && slots[flavor].allocations[v.id]) || []
    }
    function allocation (v) {
      var list = allocations(v)
      return list.filter(function (entry) { return String(entry.selling_plan_id) === selectedPlanId })[0] || list[0] || null
    }
    function activePlan () {
      var alloc = allocation(variant())
      if (!alloc) return 'once'
      if (product().requires_selling_plan) return 'auto'
      return plan
    }

    /* ---------- layout ---------- */
    function fitComps () {
      all('.de-comp').forEach(function (comp) {
        var inner = comp.querySelector('.de-comp__inner')
        if (!inner || !comp.clientWidth) return
        var scale = comp.clientWidth / 1920
        comp.style.setProperty('--comp-scale', scale)
        comp.style.height = Math.round(inner.offsetHeight * scale) + 'px'
      })
    }
    function fitGlides () {
      all('.sizes, .msizes, .bb-shop, .ms-shop > .mc').forEach(function (box) {
        var glide = box.querySelector(':scope > .sz-glide, :scope > .opt-glide')
        if (!glide) return
        var isSize = glide.classList.contains('sz-glide')
        var current = box.querySelector(isSize ? '[aria-pressed="true"]' : '.opt[aria-checked="true"]:not([hidden]), .mopt[aria-checked="true"]:not([hidden])')
        if (!current || !current.offsetWidth) { glide.style.width = '0px'; return }
        glide.style.left = current.offsetLeft + 'px'
        glide.style.width = current.offsetWidth + 'px'
        glide.style.top = current.offsetTop + 'px'
        glide.style.height = current.offsetHeight + 'px'
      })
    }
    function fit () {
      fitComps()
      fitGlides()
      updateDock()
    }

    /* ---------- rendering ---------- */
    function renderSizes () {
      var p = product()
      var index = sizeIndex(p)
      var current = variant().options[index]
      var single = hasOnlyDefault(p)
      all('[data-size-wrap]').forEach(function (el) {
        el.hidden = single
        el.textContent = 'Select Size:'
      })
      all('[data-sizes]').forEach(function (group) {
        group.hidden = single
        var mobile = group.classList.contains('msizes')
        var glide = group.querySelector('.sz-glide')
        var values = sizeValues(p, index)
        var existing = all('[data-size]', group).map(function (b) { return b.dataset.size })
        if (existing.join('\u0000') !== values.join('\u0000')) {
          all('[data-size]', group).forEach(function (b) { b.remove() })
          values.forEach(function (value) {
            var button = document.createElement('button')
            button.type = 'button'
            button.className = mobile ? 'msize' : 'size'
            button.dataset.size = value
            var span = document.createElement('span')
            span.textContent = value
            button.appendChild(span)
            group.insertBefore(button, glide)
          })
        }
        all('[data-size]', group).forEach(function (button) {
          var value = button.dataset.size
          var available = p.variants.some(function (v) { return v.options[index] === value && v.available })
          button.classList.toggle('is-soldout', !available)
          button.setAttribute('aria-pressed', String(value === current))
        })
      })
      all('[data-dock-size]').forEach(function (el) { el.textContent = slots[flavor].label + (single ? '' : ', ' + current) })
    }

    function renderPrice () {
      var v = variant()
      var alloc = allocation(v)
      var mode = activePlan()
      if (alloc) selectedPlanId = String(alloc.selling_plan_id)
      var price = mode === 'auto' && alloc ? alloc.price : v.price
      var save = alloc && v.price > 0 ? Math.round((v.price - alloc.price) * 100 / v.price) : 0
      all('[data-price]').forEach(function (el) { el.textContent = formatMoney(price, data.moneyFormat) })
      all('[data-price-once]').forEach(function (el) { el.textContent = formatMoney(v.price, data.moneyFormat) })
      all('[data-price-auto]').forEach(function (el) { el.textContent = alloc ? formatMoney(alloc.price, data.moneyFormat) : '' })
      all('[data-auto-label]').forEach(function (el) { el.textContent = save > 0 ? 'Auto-ship (save ' + save + '%)' : 'Auto-ship' })
      all('[data-save-pct]').forEach(function (el) { el.textContent = save + '%' })
      all('[data-opt="auto"]').forEach(function (el) { el.hidden = !alloc })
      all('[data-opt="once"]').forEach(function (el) { el.hidden = !!(alloc && product().requires_selling_plan) })
      all('[data-opt]').forEach(function (el) { el.setAttribute('aria-checked', String(el.dataset.opt === mode)) })
      root.dataset.plan = mode
      all('[data-delivery-frequency]').forEach(function (select) {
        var list = allocations(v)
        var options = all('option', select)
        if (options.length !== list.length || options.some(function (option, i) {
          return option.value !== String(list[i].selling_plan_id) || option.textContent !== list[i].name
        })) {
          select.textContent = ''
          list.forEach(function (entry) {
            var option = document.createElement('option')
            option.value = entry.selling_plan_id
            option.textContent = entry.name
            select.appendChild(option)
          })
        }
        select.hidden = mode !== 'auto' || !alloc
        select.value = alloc ? String(alloc.selling_plan_id) : ''
      })
      all('[data-atc]').forEach(function (button) {
        button.disabled = !v.available
        var label = button.querySelector('[data-atc-label]')
        if (label) label.textContent = v.available ? 'Add to Cart' : 'Sold out'
      })
    }

    function sync () {
      root.dataset.flavor = flavor
      all('[data-qty]').forEach(function (el) { el.textContent = quantity })
      all('[data-title-swap] [data-f], [data-desc-swap] [data-f]').forEach(function (el) {
        var out = el.dataset.f !== flavor
        el.classList.toggle('out', out)
        el.setAttribute('aria-hidden', String(out))
      })
      all('[data-flbl], [data-mflbl]').forEach(function (label) {
        label.classList.toggle('dim', (label.dataset.flbl || label.dataset.mflbl) !== flavor)
      })
      all('[data-pick], [data-mpick]').forEach(function (button) {
        button.setAttribute('aria-pressed', String((button.dataset.pick || button.dataset.mpick) === flavor))
      })
      all('.bb-shop').forEach(function (el) { el.dataset.flavor = flavor })
      all('.ms-shop').forEach(function (el) { el.dataset.want = flavor })
      var second = keys.indexOf(flavor) === 1
      all('.bb-shop [data-tile-ring]').forEach(function (el) { el.style.left = second ? '1186px' : '1036px' })
      all('.ms-shop [data-tile-ring]').forEach(function (el) { el.style.left = 'calc(' + (second ? 147 : 16) + ' * var(--u))' })
      renderSizes()
      renderPrice()
      fit()
    }

    function updateUrl () {
      if (root.dataset.context !== 'product' || product().id !== data.pageProductId || !window.history.replaceState) return
      var url = new URL(window.location.href)
      url.searchParams.set('variant', variant().id)
      window.history.replaceState({}, '', url.toString())
    }

    /* ---------- selection ---------- */
    function pick (next) {
      if (next === flavor || !slots[next]) return
      var previousSize = variant().options[sizeIndex(product())]
      flavor = next
      var p = product()
      var index = sizeIndex(p)
      var match = p.variants.filter(function (v) { return v.options[index] === previousSize })
      if (match.length) selected[flavor] = match.filter(function (v) { return v.available })[0] || match[0]
      var label = slots[flavor].label
      cans.forEach(function (can) {
        if (can.gl) can.gl.to(flavor, reduce)
        else {
          animate(can.can, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(.04) translateY(-14px)', offset: .45 }, { transform: 'scaleX(1)' }], { duration: 680, easing: 'cubic-bezier(.45,0,.25,1)' })
          later(function () { can.host.dataset.flavor = flavor }, reduce ? 0 : 300)
        }
        can.cv.setAttribute('aria-label', label + ' can')
      })
      sync()
      updateUrl()
    }

    function chooseSize (value) {
      var p = product()
      var index = sizeIndex(p)
      var current = variant()
      var candidates = p.variants.filter(function (v) {
        return v.options.every(function (option, i) { return i === index ? option === value : option === current.options[i] })
      })
      if (!candidates.length) candidates = p.variants.filter(function (v) { return v.options[index] === value })
      if (!candidates.length) return
      selected[flavor] = candidates.filter(function (v) { return v.available })[0] || candidates[0]
      sync()
      updateUrl()
    }

    /* ---------- can + views ---------- */
    all('[data-host]').forEach(function (host) {
      var mobile = host.hasAttribute('data-mobile')
      var entry = { host: host, can: host.querySelector('[data-can]'), cv: host.querySelector('[data-cv]'), gl: null }
      cans.push(entry)
      host.dataset.view = '0'
      if (!window.DeCanGL) return
      // Delta 12/29/2026 (home page speed): start the 3D can only when this can is close to the screen. On a product page that is
      // at once; on the home page it waits until the shopper scrolls towards the buy box, and the hidden phone / desktop twin never loads.
      window.DeCanGL.whenNear(host, function () { window.DeCanGL.initCanGL({
        signal: controller.signal,
        meta: window.DeCanGL.PDP_SPIN,
        cv: entry.cv,
        host: host,
        can: entry.can,
        shadow: host.querySelector(mobile ? '.mpdp-shadow' : '.pdp-shadow'),
        box: mobile ? { w: 154.51, h: 279.6, px: 77.71, py: 140.48, tilt: 11.9 * Math.PI / 180, k: 4.0333 } : { w: 314.5, h: 550.5, px: 157.8, py: 276.6, tilt: 14.32 * Math.PI / 180, k: 2 },
        tex: [host.dataset.spinCherry, host.dataset.spinPine],
        scale: function () { return mobile ? mobileScale() : (root.querySelector('.de-comp') || root).clientWidth / 1920 },
        want: function () { return flavor },
        lift: function () { return mobile ? 14 * mobileScale() : 20 },
        shadowOp: mobile ? .8 : .45
      }, function (gl) { entry.gl = gl }) })
    })

    function view (index, mobile) {
      var host = root.querySelector(mobile ? '.mpdp' : '.pdp')
      if (!host) return
      host.dataset.view = index
      if (mobile) {
        var poses = [{ r: '0deg', s: 1 }, { r: '9deg', s: 1.05 }, { r: '-8deg', s: 1.1 }]
        var inner = host.querySelector('.mpdp-can-in')
        inner.style.rotate = poses[index].r
        inner.style.scale = poses[index].s
        all('[data-mview]').forEach(function (button, j) {
          button.setAttribute('aria-pressed', String(j === index))
          button.style.left = 'calc(' + (j * 22 + (j > index ? 16 : 0)) + ' * var(--u))'
          button.style.opacity = j === index ? '0' : ''
        })
        var cur = root.querySelector('[data-dot-cur]')
        if (cur) cur.style.left = 'calc(' + index * 22 + ' * var(--u))'
      } else {
        all('[data-thumb]').forEach(function (button) {
          var active = +button.dataset.thumb === index
          button.setAttribute('aria-pressed', String(active))
          var ring = root.querySelector('[data-thumb-ring]')
          if (active && ring) ring.style.top = button.style.top
        })
      }
    }

    var mobilePhoto = root.querySelector('.mpdp')
    if (mobilePhoto) {
      var start = null
      on(mobilePhoto, 'pointerdown', function (e) { start = { x: e.clientX, y: e.clientY } })
      on(mobilePhoto, 'pointerup', function (e) {
        if (!start) return
        var dx = e.clientX - start.x
        if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(e.clientY - start.y) * 1.3) view((+mobilePhoto.dataset.view + (dx < 0 ? 1 : 2)) % 3, true)
        start = null
      })
      on(mobilePhoto, 'pointercancel', function () { start = null })
    }

    /* ---------- cart ---------- */
    function toast (text) {
      var el = root.querySelector('[data-toast]')
      if (!el) return
      el.textContent = text
      el.hidden = false
      later(function () { el.hidden = true }, 5000)
    }

    function addToCart () {
      var v = variant()
      if (busy || !v.available) return
      busy = true
      var buttons = all('[data-atc]')
      buttons.forEach(function (b) { b.setAttribute('aria-busy', 'true') })
      var item = { id: v.id, quantity: quantity }
      var alloc = allocation(v)
      if (activePlan() === 'auto' && alloc) item.selling_plan = alloc.selling_plan_id
      var request = window.DE && window.DE.cart
        ? window.DE.cart.add([item])
        : Promise.reject(new Error('Cart is still loading, please try again'))
      request
        .then(function () {
          buttons.forEach(function (b) {
            b.classList.add('added')
            later(function () { b.classList.remove('added') }, 1800)
          })
        })
        .catch(function (err) { toast(err.message || 'Could not add to cart') })
        .then(function () {
          busy = false
          buttons.forEach(function (b) { b.removeAttribute('aria-busy') })
        })
    }

    /* ---------- sticky dock (mobile) ---------- */
    function updateDock () {
      var dock = root.querySelector('[data-mdock]')
      var mainAtc = root.querySelector('[data-main-matc]')
      if (!dock || !mainAtc) return
      var footer = document.querySelector('.de-footer')
      var show = innerWidth < 1100 && mainAtc.getBoundingClientRect().bottom < 0 &&
        !document.body.classList.contains('de-no-scroll') && !(footer && footer.getBoundingClientRect().top < innerHeight - 40)
      dock.classList.toggle('show', show)
      dock.setAttribute('aria-hidden', String(!show))
      dock.inert = !show
    }

    /* ---------- events ---------- */
    on(root, 'click', function (e) {
      var button = e.target.closest('button')
      if (!button || !root.contains(button)) return
      if (button.matches('[data-pick], [data-mpick]')) pick(button.dataset.pick || button.dataset.mpick)
      else if (button.matches('[data-size]')) chooseSize(button.dataset.size)
      else if (button.matches('[data-opt]')) { plan = button.dataset.opt; sync() }
      else if (button.matches('[data-q]')) {
        quantity = Math.max(1, Math.min(99, quantity + +button.dataset.q))
        sync()
        all('[data-qty]').forEach(function (el) { animate(el, [{ transform: 'translateY(8px)', opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 300 }) })
      } else if (button.matches('[data-thumb]')) view(+button.dataset.thumb, false)
      else if (button.matches('[data-mview]')) view(+button.dataset.mview, true)
      else if (button.matches('[data-atc]')) addToCart()
    })
    on(root, 'change', function (e) {
      if (!e.target.matches('[data-delivery-frequency]')) return
      selectedPlanId = e.target.value
      sync()
    })
    /* "Add" links in other sections (hero, flavor cards) also select the flavor here */
    on(document, 'click', function (e) {
      var link = e.target.closest('a[data-flavor-pick], a[data-mpick]')
      if (!link || root.contains(link)) return
      pick(link.dataset.flavorPick || link.dataset.mpick)
    })
    /* detail accordions: the whole card toggles (summary handles its own clicks natively) */
    on(root, 'click', function (e) {
      var detail = e.target.closest('.buybox-detail')
      if (!detail || e.target.closest('summary, a, button')) return
      var selection = window.getSelection && window.getSelection()
      if (selection && String(selection)) return
      detail.open = !detail.open
    })
    on(root, 'toggle', function (e) {
      if (e.target.classList && e.target.classList.contains('buybox-detail')) fit()
    }, { capture: true })
    on(window, 'scroll', function () {
      if (!frame) frame = requestAnimationFrame(function () { frame = 0; updateDock() })
    }, { passive: true })
    on(window, 'resize', fit)
    on(document, 'cart-drawer:open', updateDock)
    on(document, 'cart-drawer:close', updateDock)
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!controller.signal.aborted) fitGlides() })
    if ('ResizeObserver' in window) {
      var resize = new ResizeObserver(function () { fit() })
      all('.de-comp, .de-comp__inner').forEach(function (comp) { resize.observe(comp) })
      observers.push(resize)
    }

    var ticker = root.querySelector('[data-ticker]')
    if (ticker && !reduce && ticker.firstElementChild) {
      var tickerAnimation = null
      var tickerObserver = new ResizeObserver(function () {
        var width = ticker.firstElementChild.getBoundingClientRect().width
        if (!width) return
        if (tickerAnimation) tickerAnimation.cancel()
        tickerAnimation = ticker.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-' + width + 'px)' }], { duration: width / mobileScale() * 28, iterations: Infinity })
        animations.push(tickerAnimation)
      })
      tickerObserver.observe(ticker.firstElementChild)
      observers.push(tickerObserver)
      on(ticker, 'pointerenter', function () { if (tickerAnimation) tickerAnimation.pause() })
      on(ticker, 'pointerleave', function () { if (tickerAnimation) tickerAnimation.play() })
    }

    /* global.js skips .fx-draw and never sees sections re-rendered by the theme editor */
    var revealEls = all('[data-fx]')
    if (reduce || (window.Shopify && window.Shopify.designMode) || !('IntersectionObserver' in window)) {
      revealEls.forEach(function (el) { el.classList.add('in') })
    } else {
      var reveal = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { entry.target.classList.add('in'); reveal.unobserve(entry.target) }
        })
      }, { threshold: .12, rootMargin: '0px 0px -8% 0px' })
      revealEls.forEach(function (el) { reveal.observe(el) })
      observers.push(reveal)
    }

    sync()
    view(0, true)

    return function destroy () {
      controller.abort()
      cans.forEach(function (can) { if (can.gl) can.gl.destroy() })
      observers.forEach(function (observer) { observer.disconnect() })
      animations.forEach(function (animation) { animation.cancel() })
      timers.forEach(clearTimeout)
      cancelAnimationFrame(frame)
    }
  }

  function boot (scope) {
    (scope || document).querySelectorAll('[data-buybox]').forEach(function (root) {
      if (instances.has(root)) return
      try { instances.set(root, init(root)) } catch (err) { console.error('Buybox failed to initialise', err) }
    })
  }
  function teardown (scope) {
    scope.querySelectorAll('[data-buybox]').forEach(function (root) {
      var destroy = instances.get(root)
      if (destroy) destroy()
      instances.delete(root)
    })
  }

  window.DEBuybox = { boot: boot, formatMoney: formatMoney, sizeIndex: sizeIndex, hideSizes: hideSizes }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { boot() })
  else boot()
  document.addEventListener('shopify:section:load', function (e) { boot(e.target) })
  document.addEventListener('shopify:section:unload', function (e) { teardown(e.target) })
})()
