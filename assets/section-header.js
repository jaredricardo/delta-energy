/* Shared header: solidifies on scroll and hides/reveals with scroll direction. */

;(function () {
  var release = null
  function initStickyHeader () {
    if (release) release()
    var header = document.getElementById('SiteHeader')
    if (!header) return

    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    var lastY = window.scrollY
    var queued = false

    function update () {
      queued = false
      var y = window.scrollY
      var dy = y - lastY
      lastY = y
      header.classList.toggle('is-solid', y > 8)
      if (!reduceMotion && dy > 4 && y > 160) header.classList.add('is-hidden')
      else if (dy < -4 || y < 160) header.classList.remove('is-hidden')
    }

    function schedule () {
      if (!queued) {
        queued = true
        requestAnimationFrame(update)
      }
    }

    window.addEventListener('scroll', schedule, { passive: true })
    release = function () { window.removeEventListener('scroll', schedule) }
    update()
  }

  document.addEventListener('DOMContentLoaded', initStickyHeader)
  document.addEventListener('shopify:section:load', function (e) {
    if (e.target.querySelector('#SiteHeader')) initStickyHeader()
  })
  document.addEventListener('mobile-nav:open', function () {
    document.querySelectorAll('[data-mobile-nav-toggle]').forEach(function (button) { button.setAttribute('aria-expanded', 'true') })
  })
  document.addEventListener('mobile-nav:close', function () {
    document.querySelectorAll('[data-mobile-nav-toggle]').forEach(function (button) { button.setAttribute('aria-expanded', 'false') })
  })
})()
