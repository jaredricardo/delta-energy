;(function () {
  var cleanup = null

  function init () {
    if (cleanup) cleanup()
    var section = document.querySelector('[data-pdp-section="main-product"]')
    if (!section) return
    var controller = new AbortController()
    var observers = []
    var animations = []
    var timers = []
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    var flavor = document.getElementById('pdp').dataset.flavor
    var quantity = 1
    var size = '12-Pack'
    var plan = 'once'
    var cans = []
    var frame = 0
    var message = null
    var drawer = document.getElementById('ingDrw')
    var previousFocus = null
    var releaseCharts = function () {}
    var releaseComparison = window.DE.initComparison(document)
    var releaseFaq = window.DE.initFaq(document)

    function all (selector, root) { return Array.from((root || document).querySelectorAll(selector)) }
    function on (target, event, fn, options) {
      target.addEventListener(event, fn, Object.assign({ signal: controller.signal }, options))
    }
    function later (fn, delay) { timers.push(setTimeout(fn, delay)) }
    function mobileScale () {
      var landscape = innerHeight < 520 && matchMedia('(orientation: landscape)').matches
      return Math.min(innerWidth, landscape ? 450 : 585) / 390
    }
    function animate (el, frames, options) {
      if (!reduce && el.animate) animations.push(el.animate(frames, options))
    }
    function fit () {
      document.body.style.setProperty('--s', document.getElementById('MainContent').clientWidth / 1920)
      document.body.style.setProperty('--uk', mobileScale())
      all('.sizes, .msizes, #shop, #mshop').forEach(function (box) {
        var glide = box.querySelector(':scope > .sz-glide, :scope > .opt-glide')
        var selected = box.querySelector(glide && glide.classList.contains('sz-glide') ? '[aria-pressed="true"]' : '.opt[aria-checked="true"], .mopt[aria-checked="true"]')
        if (!glide || !selected || !selected.offsetWidth) return
        glide.style.left = selected.offsetLeft + 'px'
        glide.style.width = selected.offsetWidth + 'px'
        glide.style.top = selected.offsetTop + 'px'
        glide.style.height = selected.offsetHeight + 'px'
      })
      updateDock()
    }
    function sync () {
      all('#qty, #mQty, #dkQty').forEach(function (el) { el.textContent = quantity })
      all('.size, .msize').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button.textContent.trim() === size))
      })
      all('.opt, .mopt').forEach(function (button) {
        button.setAttribute('aria-checked', String(button.dataset.opt === plan))
      })
      var dockSize = document.getElementById('dkSize')
      if (dockSize) dockSize.textContent = size
      all('#pdpTitle span, #mTitle span').forEach(function (span, index) {
        var out = index % 2 !== (flavor === 'pine' ? 1 : 0)
        span.classList.toggle('out', out)
        span.setAttribute('aria-hidden', String(out))
      })
      all('#pdpDesc p, #mDesc p').forEach(function (p, index) {
        var out = p.dataset.f ? p.dataset.f !== flavor : index % 2 !== (flavor === 'pine' ? 1 : 0)
        p.classList.toggle('out', out)
        p.setAttribute('aria-hidden', String(out))
      })
      all('[data-flbl], [data-mflbl]').forEach(function (label) {
        label.classList.toggle('dim', (label.dataset.flbl || label.dataset.mflbl) !== flavor)
      })
      all('[data-pick], [data-mpick]').forEach(function (button) {
        button.setAttribute('aria-pressed', String((button.dataset.pick || button.dataset.mpick) === flavor))
      })
      document.getElementById('shop').dataset.flavor = flavor
      document.getElementById('mshop').dataset.want = flavor
      document.getElementById('tileRing').style.left = flavor === 'pine' ? '1186px' : '1036px'
      document.getElementById('mTileRing').style.left = 'calc(' + (flavor === 'pine' ? 147 : 16) + ' * var(--u))'
      fit()
    }
    function pick (next) {
      if (next === flavor) return
      flavor = next
      cans.forEach(function (can) {
        if (can.gl) can.gl.to(flavor, reduce)
        else {
          animate(can.can, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(.04) translateY(-14px)', offset: .45 }, { transform: 'scaleX(1)' }], { duration: 680, easing: 'cubic-bezier(.45,0,.25,1)' })
          later(function () { can.host.dataset.flavor = flavor }, reduce ? 0 : 300)
        }
        can.cv.setAttribute('aria-label', flavor === 'pine' ? 'Pineapple Mango can' : 'Cherry Limeade can')
      })
      sync()
    }
    ;['pdp', 'mpdp'].forEach(function (id) {
      var mobile = id === 'mpdp'
      var host = document.getElementById(id)
      var can = document.getElementById(id + 'Can')
      var cv = document.getElementById(id + 'Cv')
      var entry = { host: host, can: can, cv: cv, gl: null }
      cans.push(entry)
      host.dataset.view = '0'
      if (!window.DeCanGL) return
      window.DeCanGL.initCanGL({
        signal: controller.signal,
        meta: window.DE.productCanGeometry,
        cv: cv, host: host, can: can, shadow: host.querySelector(mobile ? '.mpdp-shadow' : '.pdp-shadow'),
        box: mobile ? { w: 154.51, h: 279.6, px: 77.71, py: 140.48, tilt: 11.9 * Math.PI / 180, k: 4.0333 } : { w: 314.5, h: 550.5, px: 157.8, py: 276.6, tilt: 14.32 * Math.PI / 180, k: 2 },
        tex: [host.dataset.spinCherry, host.dataset.spinPine],
        scale: function () { return mobile ? mobileScale() : innerWidth / 1920 },
        want: function () { return flavor },
        lift: function () { return mobile ? 14 * mobileScale() : 20 },
        shadowOp: mobile ? .8 : .45
      }, function (gl) { entry.gl = gl })
    })
    function view (index, mobile) {
      var host = document.getElementById(mobile ? 'mpdp' : 'pdp')
      host.dataset.view = index
      if (mobile) {
        var poses = [{ r: '0deg', s: 1 }, { r: '9deg', s: 1.05 }, { r: '-8deg', s: 1.1 }, { r: '3deg', s: 1.18 }]
        var inner = host.querySelector('.mpdp-can-in')
        inner.style.rotate = poses[index].r
        inner.style.scale = poses[index].s
        all('[data-mview]').forEach(function (button, j) {
          button.setAttribute('aria-pressed', String(j === index))
          button.style.left = 'calc(' + (j * 22 + (j > index ? 16 : 0)) + ' * var(--u))'
          button.style.opacity = j === index ? '0' : ''
        })
        document.getElementById('mDotCur').style.left = 'calc(' + index * 22 + ' * var(--u))'
      } else {
        all('[data-thumb]').forEach(function (button) {
          button.setAttribute('aria-pressed', String(+button.dataset.thumb === index))
          if (+button.dataset.thumb === index) document.getElementById('thumbRing').style.top = button.style.top
        })
      }
    }
    var start = null
    var mobilePhoto = document.getElementById('mpdp')
    on(mobilePhoto, 'pointerdown', function (e) { start = { x: e.clientX, y: e.clientY } })
    on(mobilePhoto, 'pointerup', function (e) {
      if (!start) return
      var dx = e.clientX - start.x
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(e.clientY - start.y) * 1.3) view((+mobilePhoto.dataset.view + (dx < 0 ? 1 : 3)) % 4, true)
      start = null
    })
    on(mobilePhoto, 'pointercancel', function () { start = null })

    function updateDock () {
      var dock = document.getElementById('mDock')
      var footer = document.querySelector('.de-footer')
      if (!dock) return
      var show = innerWidth < 1100 && document.getElementById('mAtc').getBoundingClientRect().bottom < 0 &&
        !document.body.classList.contains('de-no-scroll') && !(footer && footer.getBoundingClientRect().top < innerHeight - 40)
      dock.classList.toggle('show', show)
      dock.setAttribute('aria-hidden', String(!show))
      dock.inert = !show
    }
    function addPreview () {
      all('#atc, #mAtc, #dkAtc').forEach(function (button) {
        button.classList.add('added')
        later(function () { button.classList.remove('added') }, 1800)
      })
      if (!message) {
        message = document.createElement('p')
        message.className = 'de-pdp-demo-message'
        message.setAttribute('role', 'status')
        document.body.appendChild(message)
      }
      message.textContent = 'Preview only: ' + quantity + ' × ' + size + ' ' + (flavor === 'pine' ? 'Pineapple Mango' : 'Cherry Limeade') + '. Products are not connected; nothing was added to the Shopify cart.'
      message.hidden = false
      later(function () { message.hidden = true }, 5000)
    }
    function closeDrawer () {
      drawer.classList.remove('open')
      drawer.setAttribute('aria-hidden', 'true')
      drawer.inert = true
      document.body.classList.remove('de-no-scroll')
      if (previousFocus) previousFocus.focus()
      updateDock()
    }
    if (drawer) {
      drawer.inert = true
      on(drawer, 'keydown', function (e) {
        if (e.key === 'Escape') closeDrawer()
        if (e.key !== 'Tab') return
        var focusable = all('button, a[href], [tabindex="0"]', drawer).filter(function (el) { return el.getClientRects().length })
        var first = focusable[0], last = focusable[focusable.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      })
    }
    on(document, 'click', function (e) {
      var button = e.target.closest('button, [data-hl], [data-close]')
      if (!button) return
      if (button.matches('[data-pick], [data-mpick]')) pick(button.dataset.pick || button.dataset.mpick)
      if (button.matches('.size, .msize')) { size = button.textContent.trim(); sync() }
      if (button.matches('.opt, .mopt')) { plan = button.dataset.opt; sync() }
      if (button.matches('[data-q], [data-mqty], [data-dq]')) {
        quantity = Math.max(1, Math.min(24, quantity + +(button.dataset.q || button.dataset.mqty || button.dataset.dq)))
        sync()
        all('#qty, #mQty').forEach(function (el) { animate(el, [{ transform: 'translateY(8px)', opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 300 }) })
      }
      if (button.matches('[data-thumb]')) view(+button.dataset.thumb, false)
      if (button.matches('[data-mview]')) view(+button.dataset.mview, true)
      if (button.matches('#atc, #mAtc, #dkAtc')) addPreview()
      if (button.matches('[data-panel]') && drawer) {
        previousFocus = button
        if (window.DE.cartDrawer) window.DE.cartDrawer.close()
        drawer.inert = false
        all('.ip', drawer).forEach(function (article) { article.hidden = article.dataset.p !== button.dataset.panel })
        document.getElementById('ipScroll').scrollTop = 0
        drawer.classList.add('open')
        drawer.setAttribute('aria-hidden', 'false')
        document.body.classList.add('de-no-scroll')
        drawer.querySelector('[data-close].ip-x').focus()
        updateDock()
      }
      if (button.matches('[data-close]') && drawer.contains(button)) closeDrawer()
      if (button.matches('[data-more]') && button.getAttribute('aria-disabled') !== 'true' && button.getAttribute('aria-busy') !== 'true') {
        var list = button.parentElement, more = list.querySelector('.rv-more')
        button.classList.add('loading')
        button.setAttribute('aria-busy', 'true')
        later(function () {
          all(':scope > .rv, :scope > .mrv', list).slice(0, 4).forEach(function (review, index) {
            var clone = review.cloneNode(true)
            clone.classList.add('in')
            clone.style.setProperty('--mi', index)
            more.appendChild(clone)
            more.appendChild(document.createElement('hr'))
          })
          var mobile = more.classList.contains('m')
          var reviews = button.closest('[data-pdp-section="product-reviews"]')
          reviews.style.setProperty(mobile ? '--rvxm' : '--rvx', more.scrollHeight + (mobile ? 24 * mobileScale() : 22) + 'px')
          button.classList.remove('loading')
          button.removeAttribute('aria-busy')
          button.setAttribute('aria-disabled', 'true')
          fit()
        }, reduce ? 0 : 480)
      }
    })
    all('[data-dots]').forEach(function (dots) {
      var track = document.getElementById(dots.dataset.dots)
      var previous = -1
      function paint () {
        var step = track.children[1].offsetLeft - track.children[0].offsetLeft
        var index = step > 0 ? Math.round(track.scrollLeft / step) : 0
        all('button', dots).forEach(function (button, j) {
          button.setAttribute('aria-pressed', String(j === index))
          button.style.left = 'calc(' + (j * 22 + (j > index ? 16 : 0)) + ' * var(--u))'
          button.style.opacity = j === index ? '0' : ''
        })
        var current = dots.querySelector('.cur')
        current.style.left = 'calc(' + index * 22 + ' * var(--u))'
        if (previous >= 0 && previous !== index) {
          var u = mobileScale(), a = previous * 22 * u, b = index * 22 * u
          animate(current, [{ left: a + 'px', width: 28 * u + 'px' }, { left: Math.min(a, b) + 'px', width: Math.abs(b - a) + 28 * u + 'px', offset: .5 }, { left: b + 'px', width: 28 * u + 'px' }], { duration: 520, easing: 'cubic-bezier(.45,0,.25,1)' })
        }
        previous = index
      }
      all('button', dots).forEach(function (button, index) {
        on(button, 'click', function () { track.scrollTo({ left: index * (track.children[1].offsetLeft - track.children[0].offsetLeft), behavior: reduce ? 'auto' : 'smooth' }) })
      })
      on(track, 'scroll', paint, { passive: true })
      var resize = new ResizeObserver(paint)
      resize.observe(track)
      observers.push(resize)
      paint()
    })
    var chart = document.getElementById('mChart')
    var bar = document.querySelector('.mprog')
    var thumb = document.getElementById('mChartThumb')
    if (chart && bar && thumb) {
      function maximum () { return Math.max(0, chart.scrollWidth - chart.clientWidth) }
      function travel () { return Math.max(1, bar.clientWidth - thumb.offsetWidth) }
      function chartPosition () {
        var ratio = maximum() ? chart.scrollLeft / maximum() : 0
        thumb.style.translate = ratio * travel() + 'px 0'
        bar.setAttribute('aria-valuenow', String(Math.round(ratio * 100)))
      }
      var drag = null
      on(chart, 'scroll', chartPosition, { passive: true })
      on(bar, 'pointerdown', function (e) {
        if (e.button) return
        e.preventDefault()
        var rect = bar.getBoundingClientRect(), thumbRect = thumb.getBoundingClientRect()
        if (e.clientX < thumbRect.left || e.clientX > thumbRect.right) chart.scrollLeft = Math.max(0, Math.min(1, (e.clientX - rect.left - thumbRect.width / 2) / travel())) * maximum()
        drag = { x: e.clientX, left: chart.scrollLeft }
        bar.setPointerCapture(e.pointerId)
        bar.classList.add('drag')
      })
      on(bar, 'pointermove', function (e) { if (drag) chart.scrollLeft = drag.left + (e.clientX - drag.x) * maximum() / travel() })
      ;['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (event) {
        on(bar, event, function () { drag = null; bar.classList.remove('drag') })
      })
      on(bar, 'keydown', function (e) {
        var delta = { ArrowRight: 1, ArrowLeft: -1, PageDown: 3, PageUp: -3 }[e.key]
        if (delta) { e.preventDefault(); chart.scrollBy({ left: delta * 80 * mobileScale(), behavior: reduce ? 'auto' : 'smooth' }) }
        if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); chart.scrollTo({ left: e.key === 'Home' ? 0 : maximum(), behavior: reduce ? 'auto' : 'smooth' }) }
      })
      var chartDrag = null
      on(chart, 'pointerdown', function (e) {
        if (e.pointerType !== 'mouse' || e.button) return
        e.preventDefault()
        chartDrag = { x: e.clientX, left: chart.scrollLeft }
        chart.setPointerCapture(e.pointerId)
        chart.classList.add('drag')
      })
      on(chart, 'pointermove', function (e) { if (chartDrag) chart.scrollLeft = chartDrag.left - (e.clientX - chartDrag.x) })
      ;['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (event) {
        on(chart, event, function () { chartDrag = null; chart.classList.remove('drag') })
      })
    }
    var reveal = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add('in'); reveal.unobserve(entry.target) }
      })
    }, { threshold: .12, rootMargin: '0px 0px -8% 0px' })
    observers.push(reveal)
    all('[data-pdp-section] [data-fx]').forEach(function (el) {
      if (reduce || section.contains(el)) el.classList.add('in')
      else reveal.observe(el)
    })
    function scroll () {
      frame = 0
      updateDock()
      if (reduce) return
      all('.occ-par').forEach(function (el) {
        var rect = el.parentElement.getBoundingClientRect()
        var scale = innerWidth < 1100 ? mobileScale() : innerWidth / 1920
        el.style.setProperty('--py', Math.max(-24, Math.min(24, (rect.top + rect.height / 2 - innerHeight / 2) * .035 / scale)))
      })
    }
    on(window, 'scroll', function () { if (!frame) frame = requestAnimationFrame(scroll) }, { passive: true })
    on(window, 'resize', fit)
    on(document, 'cart-drawer:open', updateDock)
    on(document, 'cart-drawer:close', updateDock)
    all('.size, .msize').forEach(function (button) {
      if (!button.firstElementChild) { var span = document.createElement('span'); span.textContent = button.textContent; button.replaceChildren(span) }
    })
    sync()
    releaseCharts = window.DE.initProductCharts()
    view(0, true)
    animate(document.getElementById('MainContent'), [{ opacity: 0 }, { opacity: 1 }], { duration: 216, easing: 'cubic-bezier(0,0,.2,1)' })
    if (!reduce) animate(document.getElementById(innerWidth < 1100 ? 'mpdp' : 'pdp'), [{ scale: '1.05', opacity: .6 }, { scale: '1', opacity: 1 }], { duration: 792, easing: 'cubic-bezier(.2,.7,.2,1)' })
    var ticker = document.querySelector('.mship-tk')
    if (ticker && !reduce) {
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
    cleanup = function () {
      if (drawer && drawer.classList.contains('open')) {
        drawer.classList.remove('open')
        drawer.setAttribute('aria-hidden', 'true')
        drawer.inert = true
        document.body.classList.remove('de-no-scroll')
      }
      var dock = document.getElementById('mDock')
      if (dock) { dock.classList.remove('show'); dock.setAttribute('aria-hidden', 'true'); dock.inert = true }
      controller.abort()
      cans.forEach(function (can) { if (can.gl) can.gl.destroy() })
      observers.forEach(function (observer) { observer.disconnect() })
      animations.forEach(function (animation) { animation.cancel() })
      timers.forEach(clearTimeout)
      cancelAnimationFrame(frame)
      releaseCharts()
      releaseComparison()
      releaseFaq()
      if (message) message.remove()
    }
  }
  document.addEventListener('DOMContentLoaded', init)
  document.addEventListener('shopify:section:load', init)
  document.addEventListener('shopify:section:unload', function (e) {
    if (e.target.querySelector('[data-pdp-section="main-product"]') && cleanup) { cleanup(); cleanup = null }
  })
})()
