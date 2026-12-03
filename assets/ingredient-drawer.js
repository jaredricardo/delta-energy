;(function () {
  var drawer = document.getElementById('ingDrw')
  if (!drawer) return
  var previousFocus = null
  drawer.inert = true

  function fit () {
    var landscape = innerHeight < 520 && matchMedia('(orientation: landscape)').matches
    var scale = innerWidth < 1100
      ? Math.min(innerWidth, landscape ? 450 : 585) / 390
      : (document.getElementById('MainContent') || document.body).clientWidth / 1920
    drawer.style.setProperty('--k', scale)
  }
  function close () {
    drawer.classList.remove('open')
    drawer.setAttribute('aria-hidden', 'true')
    drawer.inert = true
    document.body.classList.remove('de-no-scroll')
    if (previousFocus && previousFocus.isConnected) previousFocus.focus()
    window.dispatchEvent(new Event('scroll'))
  }
  document.addEventListener('click', function (event) {
    var trigger = event.target.closest('button[data-panel]')
    if (trigger) {
      var article = drawer.querySelector('[data-p="' + trigger.dataset.panel + '"]')
      if (!article) { console.error('Ingredient panel not found:', trigger.dataset.panel); return }
      if (window.DE && window.DE.cartDrawer) window.DE.cartDrawer.close()
      previousFocus = trigger
      drawer.querySelectorAll('.ip').forEach(function (panel) { panel.hidden = panel !== article })
      drawer.querySelector('.ip-scroll').scrollTop = 0
      fit()
      drawer.inert = false
      drawer.classList.add('open')
      drawer.setAttribute('aria-hidden', 'false')
      document.body.classList.add('de-no-scroll')
      drawer.querySelector('.ip-x').focus()
      window.dispatchEvent(new Event('scroll'))
    } else if (event.target.closest('#ingDrw [data-close]')) close()
  })
  drawer.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') { event.preventDefault(); close(); return }
    if (event.key !== 'Tab') return
    var focusable = Array.from(drawer.querySelectorAll('button, a[href], [tabindex="0"]')).filter(function (element) {
      return element.getClientRects().length
    })
    var first = focusable[0], last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  })
  document.addEventListener('shopify:section:unload', function () {
    if (drawer.classList.contains('open')) close()
  })
  window.addEventListener('resize', fit)
  fit()
})()
