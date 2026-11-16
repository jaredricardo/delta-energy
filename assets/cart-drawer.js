/* Delta Energy — cart-drawer.js
   AJAX cart: DE.cart.add / DE.cart.change re-render the drawer through the
   Section Rendering API (sections/cart-drawer.liquid). Every product form
   posting to /cart/add is intercepted sitewide, and the drawer only opens
   once the add succeeds. Opening/closing lives in global.js (DE.cartDrawer). */

;(function () {
  window.DE = window.DE || {}

  var SECTION = 'cart-drawer'
  var root = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/'
  var queue = Promise.resolve()

  function drawer () { return document.getElementById('CartDrawer') }

  function enqueue (task) {
    var run = queue.then(task, task)
    queue = run.catch(function () {})
    return run
  }

  function setBusy (on) {
    var d = drawer()
    if (d) d.classList.toggle('is-busy', on)
  }

  function showError (msg) {
    var el = document.querySelector('[data-cart-error]')
    if (!el) return
    el.textContent = msg || ''
    el.hidden = !msg
  }

  function updateCount (count) {
    document.querySelectorAll('[data-cart-count]').forEach(function (el) {
      el.textContent = count
    })
  }

  function render (html) {
    var inner = document.querySelector('#CartDrawer [data-cart-inner]')
    if (!inner || !html) return
    var doc = new DOMParser().parseFromString(html, 'text/html')
    var fresh = doc.querySelector('[data-cart-inner]')
    if (!fresh) return

    var active = document.activeElement
    var focusKey = active && inner.contains(active) && active.getAttribute('data-focus-key')

    inner.innerHTML = fresh.innerHTML
    inner.setAttribute('data-count', fresh.getAttribute('data-count'))
    updateCount(fresh.getAttribute('data-count'))

    if (focusKey) {
      var target = inner.querySelector('[data-focus-key="' + focusKey + '"]')
      ;(target || inner.querySelector('[data-drawer-close]')).focus()
    }
  }

  function post (url, body) {
    var isForm = body instanceof FormData
    return fetch(root + url, {
      method: 'POST',
      headers: isForm
        ? { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
        : { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: isForm ? body : JSON.stringify(body)
    }).then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok || data.status) {
          var err = new Error(data.description || data.message || 'Something went wrong. Please try again.')
          err.data = data
          throw err
        }
        return data
      })
    })
  }

  function refresh () {
    return fetch(root + '?sections=' + SECTION)
      .then(function (res) { return res.json() })
      .then(function (data) { render(data[SECTION]) })
  }

  function afterUpdate (data, type) {
    if (data.sections && data.sections[SECTION]) return render(data.sections[SECTION])
    return refresh()
  }

  /* items: array of {id, quantity, selling_plan?, properties?} or a FormData */
  function add (items, opts) {
    opts = opts || {}
    return enqueue(function () {
      var body
      if (items instanceof FormData) {
        body = items
        body.append('sections', SECTION)
        body.append('sections_url', window.location.pathname)
      } else {
        body = { items: items, sections: SECTION, sections_url: window.location.pathname }
      }
      setBusy(true)
      showError('')
      return post('cart/add.js', body)
        .then(function (data) {
          return Promise.resolve(afterUpdate(data)).then(function () {
            document.dispatchEvent(new CustomEvent('cart:updated', { detail: { action: 'add', response: data } }))
            if (opts.open !== false && DE.cartDrawer) DE.cartDrawer.open()
            return data
          })
        })
        .finally(function () { setBusy(false) })
    })
  }

  function change (line, quantity) {
    return enqueue(function () {
      setBusy(true)
      showError('')
      return post('cart/change.js', {
        line: Number(line),
        quantity: Math.max(0, Number(quantity)),
        sections: SECTION,
        sections_url: window.location.pathname
      })
        .then(function (data) {
          return Promise.resolve(afterUpdate(data)).then(function () {
            document.dispatchEvent(new CustomEvent('cart:updated', { detail: { action: 'change', response: data } }))
            return data
          })
        })
        .catch(function (err) {
          showError(err.message)
          return refresh()
        })
        .finally(function () { setBusy(false) })
    })
  }

  DE.cart = { add: add, change: change, refresh: refresh, render: render }

  /* quantity +/- and remove links inside the drawer */
  document.addEventListener('click', function (e) {
    var link = e.target.closest('#CartDrawer [data-cart-line]')
    if (!link) return
    e.preventDefault()
    change(link.getAttribute('data-cart-line'), link.getAttribute('data-cart-qty'))
  })

  /* any product form on the site: add via AJAX, open the cart only on success */
  document.addEventListener('submit', function (e) {
    var form = e.target
    if (!(form instanceof HTMLFormElement)) return
    var action = form.getAttribute('action') || ''
    if (action.indexOf('/cart/add') === -1 || form.hasAttribute('data-no-ajax')) return
    e.preventDefault()

    var btn = e.submitter || form.querySelector('[type="submit"]')
    if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true') }

    add(new FormData(form))
      .catch(function (err) {
        showError('')
        form.dispatchEvent(new CustomEvent('cart:error', { bubbles: true, detail: { message: err.message } }))
        var msg = form.querySelector('[data-cart-form-error]')
        if (msg) { msg.textContent = err.message; msg.hidden = false } else { window.alert(err.message) }
      })
      .finally(function () {
        if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy') }
      })
  })
})()
