/* Delta Energy — home-difference section JS
   Mobile comparison tabs swap which competitor column is shown against
   the fixed Delta Energy column (ported from the mock's mSetComp()). */

;(function () {
  var COMPARE = {
    sugary: { label: 'Sugary<br>Energy Drinks', yes: [] },
    coffee: { label: 'Cup of<br>Coffee', yes: [0, 2, 4] },
    soda: { label: 'Soda', yes: [4] },
    noot: { label: 'Nootropics', yes: [0, 2, 3, 4] }
  }

  window.DE = window.DE || {}
  window.DE.initComparison = function (root) {
    var tabs = root.querySelectorAll('.mtab')
    var tabRow = root.querySelector('.mtabs')
    var colHead = root.querySelector('#mColH')
    var cells = root.querySelectorAll('.mcell')
    var listeners = []
    if (!tabs.length || !colHead) return function () {}

    function setComparison (key) {
      tabs.forEach(function (tab) { tab.setAttribute('aria-selected', String(tab.dataset.comp === key)) })

      var spans = colHead.querySelectorAll('span')
      var current = spans[0].classList.contains('out') ? spans[1] : spans[0]
      var next = current === spans[0] ? spans[1] : spans[0]
      next.innerHTML = COMPARE[key].label
      current.classList.add('out')
      next.classList.remove('out')

      cells.forEach(function (cell, i) {
        var yes = COMPARE[key].yes.indexOf(i) !== -1
        cell.classList.toggle('is-yes', yes)
        cell.classList.toggle('is-no', !yes)
      })

      var activeTab = Array.prototype.find.call(tabs, function (t) { return t.dataset.comp === key })
      if (activeTab && tabRow && tabRow.scrollWidth > tabRow.clientWidth) {
        tabRow.scrollTo({
          left: Math.max(0, activeTab.offsetLeft - tabRow.clientWidth / 2 + activeTab.offsetWidth / 2),
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
        })
      }
    }

    tabs.forEach(function (tab) {
      var listener = function () { setComparison(tab.dataset.comp) }
      tab.addEventListener('click', listener)
      listeners.push(function () { tab.removeEventListener('click', listener) })
    })

    setComparison('sugary')
    return function () { listeners.forEach(function (remove) { remove() }) }
  }
  document.addEventListener('DOMContentLoaded', function () {
    if (!document.body.classList.contains('de-pdp-page')) window.DE.initComparison(document)
  })
})()
