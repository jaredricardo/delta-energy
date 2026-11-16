/* Delta Energy — shared behaviour for the product page sections
   (ingredients drawer, reviews, carousels, chart scrubber, reveal, parallax).
   The buybox lives in section-product-buybox.js. Each product-* section loads
   this file, so it runs once and re-initialises on theme editor section loads. */
;(function () {
  if (window.__deProductJs) return
  window.__deProductJs = true
  var cleanup = null

  function mobileScale () {
    var landscape = innerHeight < 520 && matchMedia('(orientation: landscape)').matches
    return Math.min(innerWidth, landscape ? 450 : 585) / 390
  }

  function init () {
    if (cleanup) cleanup()
    cleanup = null
    if (!document.querySelector('[data-pdp-section]')) return
    var controller = new AbortController()
    var observers = []
    var animations = []
    var timers = []
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    var frame = 0
    var drawer = document.getElementById('ingDrw')
    var previousFocus = null
    var DE = window.DE || {}
    var noop = function () {}
    var releaseCharts = noop
    var releaseComparison = DE.initComparison ? DE.initComparison(document) || noop : noop
    var releaseFaq = DE.initFaq ? DE.initFaq(document) || noop : noop

    function all (selector, root) { return Array.from((root || document).querySelectorAll(selector)) }
    function on (target, event, fn, options) {
      target.addEventListener(event, fn, Object.assign({ signal: controller.signal }, options))
    }
    function later (fn, delay) { timers.push(setTimeout(fn, delay)) }
    function animate (el, frames, options) {
      if (!reduce && el.animate) animations.push(el.animate(frames, options))
    }
    function fit () {
      var main = document.getElementById('MainContent') || document.body
      document.body.style.setProperty('--s', main.clientWidth / 1920)
      document.body.style.setProperty('--uk', mobileScale())
    }
    function closeDrawer () {
      drawer.classList.remove('open')
      drawer.setAttribute('aria-hidden', 'true')
      drawer.inert = true
      document.body.classList.remove('de-no-scroll')
      if (previousFocus) previousFocus.focus()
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
      if (button.matches('[data-panel]') && drawer) {
        previousFocus = button
        if (DE.cartDrawer) DE.cartDrawer.close()
        drawer.inert = false
        all('.ip', drawer).forEach(function (article) { article.hidden = article.dataset.p !== button.dataset.panel })
        document.getElementById('ipScroll').scrollTop = 0
        drawer.classList.add('open')
        drawer.setAttribute('aria-hidden', 'false')
        document.body.classList.add('de-no-scroll')
        drawer.querySelector('[data-close].ip-x').focus()
        window.dispatchEvent(new Event('scroll'))
      }
      if (button.matches('[data-close]') && drawer && drawer.contains(button)) { closeDrawer(); window.dispatchEvent(new Event('scroll')) }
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
      if (reduce) el.classList.add('in')
      else reveal.observe(el)
    })
    function scroll () {
      frame = 0
      if (reduce) return
      all('.occ-par').forEach(function (el) {
        var rect = el.parentElement.getBoundingClientRect()
        var scale = innerWidth < 1100 ? mobileScale() : innerWidth / 1920
        el.style.setProperty('--py', Math.max(-24, Math.min(24, (rect.top + rect.height / 2 - innerHeight / 2) * .035 / scale)))
      })
    }
    on(window, 'scroll', function () { if (!frame) frame = requestAnimationFrame(scroll) }, { passive: true })
    on(window, 'resize', fit)
    fit()
    scroll()
    if (DE.initProductCharts) releaseCharts = DE.initProductCharts() || noop
    cleanup = function () {
      if (drawer && drawer.classList.contains('open')) {
        drawer.classList.remove('open')
        drawer.setAttribute('aria-hidden', 'true')
        drawer.inert = true
        document.body.classList.remove('de-no-scroll')
      }
      controller.abort()
      observers.forEach(function (observer) { observer.disconnect() })
      animations.forEach(function (animation) { animation.cancel() })
      timers.forEach(clearTimeout)
      cancelAnimationFrame(frame)
      releaseCharts()
      releaseComparison()
      releaseFaq()
    }
  }
  /* deferred helper scripts (charts, FAQ, comparison) may load after this one */
  if (document.readyState === 'complete') init()
  else document.addEventListener('DOMContentLoaded', init)
  document.addEventListener('shopify:section:load', function (e) {
    if (e.target.querySelector('[data-pdp-section]')) init()
  })
  document.addEventListener('shopify:section:unload', function (e) {
    if (!e.target.querySelector('[data-pdp-section]')) return
    /* re-init after the DOM removal so the remaining sections keep working */
    setTimeout(init, 0)
  })
})()
