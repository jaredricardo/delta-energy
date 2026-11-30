/* Delta Energy — home-faq section JS
   Accordion interactions and content-driven desktop section sizing. */

;(function () {
  window.DE = window.DE || {}
  window.DE.initFaq = function (root) {
    var listeners = []
    root.querySelectorAll('.sec-faq').forEach(function (section) {
      var columns = section.querySelectorAll('.qcol')
      var homeComp = section.closest('.faq-comp')
      var productComp = section.closest('.de-pdp-desktop')
      if (!columns.length || (!homeComp && !productComp)) return

      var resize = function () {
        var height = productComp ? 650 : 778
        columns.forEach(function (column) {
          height = Math.max(height, column.offsetTop + column.scrollHeight + 72)
        })
        section.style.height = height + 'px'
        if (productComp) {
          productComp.style.setProperty('--pdp-height', height + 'px')
        } else {
          var comp = homeComp.closest('.de-comp')
          homeComp.style.height = height + 'px'
          comp.style.height = Math.round(height * (comp.clientWidth / 1920)) + 'px'
        }
      }

      var observer = new ResizeObserver(resize)
      columns.forEach(function (column) { observer.observe(column) })
      resize()
      listeners.push(function () { observer.disconnect() })
    })
    root.querySelectorAll('.qa-q').forEach(function (btn) {
      var listener = function () {
        var item = btn.closest('.qa')
        var isOpen = item.classList.contains('open')
        item.classList.toggle('open', !isOpen)
        btn.setAttribute('aria-expanded', String(!isOpen))
      }
      btn.addEventListener('click', listener)
      listeners.push(function () { btn.removeEventListener('click', listener) })
    })
    return function () { listeners.forEach(function (remove) { remove() }) }
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!document.body.classList.contains('de-pdp-page')) {
      window.DE.initFaq(document)
    }
  })
})()
