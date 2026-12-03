;(function () {
  var instances = new Map()

  function init (section) {
    if (instances.has(section)) {
      instances.get(section).bindBuybox()
      return
    }

    var reviews = Array.from(section.querySelectorAll('[data-review-category]'))
    var button = section.querySelector('.de-reviews__more')
    var buybox = null
    var observer = null
    var flavor = section.dataset.reviewFlavor
    var visibleCount = 4

    function render () {
      var matching = 0
      reviews.forEach(function (review) {
        var matches = review.dataset.reviewCategory === 'general' || review.dataset.reviewCategory === flavor
        if (matches) matching++
        review.hidden = !matches || matching > visibleCount
      })
      button.hidden = matching <= visibleCount
    }

    button.addEventListener('click', function () {
      visibleCount += 4
      render()
    })

    function bindBuybox () {
      var nextBuybox = document.querySelector('[data-buybox]')
      if (nextBuybox === buybox) return
      if (observer) observer.disconnect()
      buybox = nextBuybox
      flavor = buybox ? buybox.dataset.flavor : section.dataset.reviewFlavor
      visibleCount = 4
      if (buybox) {
        observer = new MutationObserver(function () {
          if (flavor === buybox.dataset.flavor) return
          flavor = buybox.dataset.flavor
          visibleCount = 4
          render()
        })
        observer.observe(buybox, { attributes: true, attributeFilter: ['data-flavor'] })
      }
      render()
    }

    instances.set(section, { bindBuybox: bindBuybox, disconnect: function () { if (observer) observer.disconnect() } })
    bindBuybox()
    render()
  }

  function initAll () {
    document.querySelectorAll('[data-pdp-section="product-reviews"]').forEach(init)
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAll)
  else initAll()
  document.addEventListener('shopify:section:load', initAll)
  document.addEventListener('shopify:section:unload', function (event) {
    instances.forEach(function (instance, section) {
      if (event.target.contains(section)) {
        instance.disconnect()
        instances.delete(section)
      }
    })
  })
})()
