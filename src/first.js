// Runs before everything else, in words that every browser knows. It sets the language before anything is drawn, and says why when the
// page cannot start.
(function () {
  var page = document.documentElement, asked = /[?&]lang=(ar|en)\b/.exec(location.search)
  var kept, first = (navigator.languages || [navigator.language])[0]
  try { kept = localStorage.getItem('zumala.lang') } catch (refused) { /* a browser that keeps nothing */ }
  page.lang = asked ? asked[1] : /^(ar|en)$/.test(kept) ? kept : /^ar\b/i.test(first) ? 'ar' : 'en'
  page.dir = page.lang === 'ar' ? 'rtl' : 'ltr'

  function tooOld() {
    document.getElementById('old').hidden = false
    document.getElementById('app').hidden = true
  }
  window.onerror = window.onunhandledrejection = tooOld // until the page is drawn, see main.ts
  // Chrome 110, Firefox 115 and Safari 16.4 have both.
  if (!window.CompressionStream || ![].toReversed) document.addEventListener('DOMContentLoaded', tooOld)
})()
