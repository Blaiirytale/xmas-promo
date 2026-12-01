/* Live countdown to CONFIG.promoEndISO. Fires "xp:ended" on document once when time runs out. */
(function () {
  'use strict';

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  window.XPCountdown = {
    start: function (el, endISO) {
      var XP = window.XP;
      var end = new Date(endISO).getTime();
      if (!el || isNaN(end)) { if (el) el.hidden = true; return; }
      var timer = null, fired = false;

      function render() {
        var left = end - Date.now();
        if (left <= 0) {
          el.className = 'countdown is-ended';
          el.textContent = XP.ui('ended');
          if (timer) { clearInterval(timer); timer = null; }
          if (!fired) { fired = true; document.dispatchEvent(new CustomEvent('xp:ended')); }
          return;
        }
        var s = Math.floor(left / 1000);
        var d = Math.floor(s / 86400); s -= d * 86400;
        var hh = Math.floor(s / 3600); s -= hh * 3600;
        var mm = Math.floor(s / 60); s -= mm * 60;
        var zh = XP.lang() === 'zh';
        var dayTxt = d > 0 ? (zh ? d + ' ' + XP.ui('days') + ' ' : d + ' ' + XP.ui(d === 1 ? 'day' : 'days') + ' ') : '';
        el.innerHTML = '';
        el.appendChild(XP.svgUse('d-sparkle', 'cd-star'));
        el.appendChild(XP.h('span', { class: 'cd-label', text: XP.ui('endsIn') }));
        el.appendChild(XP.h('span', { class: 'cd-time', text: dayTxt + pad(hh) + ':' + pad(mm) + ':' + pad(s) }));
        el.setAttribute('aria-label', XP.ui('endsIn') + ' ' + dayTxt + pad(hh) + ':' + pad(mm));
      }

      render();
      // align ticks to the second
      setTimeout(function () { render(); timer = setInterval(render, 1000); }, 1000 - (Date.now() % 1000));
      XP.onLang(render);
    }
  };
})();
