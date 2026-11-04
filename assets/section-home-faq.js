/* Delta Energy — home-faq section JS
   Simple single-open accordion for the FAQ list (desktop + mobile). */

;(function () {
  window.DE = window.DE || {}
  window.DE.initFaq = function (root) {
    var listeners = []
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
    if (!document.body.classList.contains('de-pdp-page')) window.DE.initFaq(document)
  })
})()
