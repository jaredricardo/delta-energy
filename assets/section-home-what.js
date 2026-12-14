/* Delta Energy — home-what section JS
   Product card tilt-toward-cursor effect, ported from the mock's
   `[data-card]` pointermove handler: the card rotates slightly on its 3D
   perspective, the can inside drifts/tilts, and the shadow shifts to match. */

;(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  /* Smallest pack sold on the site (hidden sizes are dropped by hideSizes in section-product-buybox.js). */
  function starterPack (key) {
    var json = document.querySelector('[data-buybox][data-context="home"] [data-buybox-json]')
    if (!json || !window.DEBuybox) throw new Error('Product information is unavailable. Please try again later.')
    var data = JSON.parse(json.textContent)
    var slot = data.slots[key]
    if (!slot) throw new Error('This flavor is unavailable.')
    var product = window.DEBuybox.hideSizes(slot.product)
    var index = window.DEBuybox.sizeIndex(product)
    var packs = product.variants
      .map(function (variant) { return { variant: variant, count: parseInt(variant.options[index], 10) } })
      .filter(function (pack) { return pack.count > 0 })
      .sort(function (a, b) { return a.count - b.count })
    if (!packs.length) throw new Error('This pack is unavailable. Please choose a product in the shop section.')
    var smallest = packs.filter(function (pack) { return pack.count === packs[0].count })
    if (smallest.length !== 1) throw new Error('This pack is unavailable. Please choose a product in the shop section.')
    return { product: product, variant: smallest[0].variant, size: smallest[0].count + '-pack', moneyFormat: data.moneyFormat }
  }

  function updatePrices () {
    document.querySelectorAll('[data-what-price]').forEach(function (element) {
      try {
        var item = starterPack(element.dataset.whatPrice)
        element.textContent = window.DEBuybox.formatMoney(item.variant.price, item.moneyFormat)
        var size = element.parentNode.querySelector('[data-what-size]')
        if (size) size.textContent = item.size
      } catch (error) {
        element.textContent = 'Unavailable'
        console.error('Could not load pack price:', error)
      }
    })
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-what-add]')
    if (!button || button.disabled) return
    var item
    try {
      item = starterPack(button.dataset.whatAdd)
      if (!item.variant.available) throw new Error('This pack is sold out.')
      if (item.product.requires_selling_plan) throw new Error('Please choose a subscription in the shop section.')
      if (!window.DE || !window.DE.cart) throw new Error('Cart is still loading, please try again.')
    } catch (error) {
      window.alert(error.message)
      return
    }
    var buttons = document.querySelectorAll('[data-what-add="' + button.dataset.whatAdd + '"]')
    buttons.forEach(function (element) { element.disabled = true; element.setAttribute('aria-busy', 'true') })
    window.DE.cart.add([{ id: item.variant.id, quantity: 1 }])
      .catch(function (error) { window.alert(error.message || 'Could not add to cart. Please try again.') })
      .finally(function () {
        buttons.forEach(function (element) { element.disabled = false; element.removeAttribute('aria-busy') })
      })
  })

  document.addEventListener('shopify:section:load', updatePrices)

  document.addEventListener('DOMContentLoaded', function () {
    updatePrices()
    if (reduce) return
    document.querySelectorAll('[data-card]').forEach(function (wrap) {
      var card = wrap.querySelector('.pcard')
      var can = wrap.querySelector('.pcan')
      var sh = wrap.querySelector('.pshadow')
      if (!card || !can || !sh) return

      wrap.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return
        var r = wrap.getBoundingClientRect()
        var rx = ((e.clientX - r.left) / r.width) * 2 - 1
        var ry = ((e.clientY - r.top) / r.height) * 2 - 1
        wrap.classList.add('hovering')
        card.style.transform = 'rotateX(' + (-ry * 6).toFixed(2) + 'deg) rotateY(' + (rx * 8).toFixed(2) + 'deg)'
        can.style.translate = (rx * 16).toFixed(1) + 'px ' + (ry * 10 - 14).toFixed(1) + 'px'
        can.style.rotate = (rx * 4).toFixed(2) + 'deg'
        sh.style.translate = (rx * 10).toFixed(1) + 'px 0'
        sh.style.scale = '0.85'
      })

      wrap.addEventListener('pointerleave', function () {
        wrap.classList.remove('hovering')
        card.style.transform = ''
        can.style.translate = ''
        can.style.rotate = ''
        sh.style.translate = ''
        sh.style.scale = ''
      })
    })
  })
})()
