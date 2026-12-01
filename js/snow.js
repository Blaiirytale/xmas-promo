/* Light falling snow on a canvas. ~30 fps, pauses when the tab is hidden, off for prefers-reduced-motion. */
(function () {
  'use strict';

  window.XPSnow = {
    start: function (canvas) {
      if (!canvas || !canvas.getContext) return;
      var ctx = canvas.getContext('2d');
      var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      var flakes = [], w = 0, h = 0, raf = 0, last = 0, resizeT = 0;

      function make(anywhere) {
        return {
          x: Math.random() * w,
          y: anywhere ? Math.random() * h : -6,
          r: 0.9 + Math.random() * 2.4,
          v: 0.22 + Math.random() * 0.5,
          p: Math.random() * Math.PI * 2,
          a: 0.55 + Math.random() * 0.45
        };
      }

      function resize() {
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = window.innerWidth; h = window.innerHeight;
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        var n = Math.round(Math.min(60, Math.max(22, (w * h) / 15000)));
        while (flakes.length < n) flakes.push(make(true));
        flakes.length = n;
      }

      function frame(t) {
        raf = requestAnimationFrame(frame);
        if (t - last < 32) return;               // ~30 fps is plenty
        var dt = last ? Math.min(3, (t - last) / 16.7) : 1;
        last = t;
        ctx.clearRect(0, 0, w, h);
        for (var i = 0; i < flakes.length; i++) {
          var f = flakes[i];
          f.p += 0.012 * dt;
          f.y += f.v * dt * (0.7 + f.r * 0.25);
          f.x += Math.sin(f.p) * 0.3 * dt;
          if (f.y > h + 6) { flakes[i] = make(false); continue; }
          if (f.x < -6) f.x = w + 6; else if (f.x > w + 6) f.x = -6;
          ctx.globalAlpha = f.a;
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 1.1, 0, 6.283);
          ctx.fillStyle = 'rgba(120,104,84,.16)'; ctx.fill();   // soft halo so flakes show on cream paper
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283);
          ctx.fillStyle = '#fff'; ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      function run() {
        var off = (mq && mq.matches) || document.hidden;
        if (off) {
          if (raf) { cancelAnimationFrame(raf); raf = 0; }
          ctx.clearRect(0, 0, w, h);
          canvas.style.display = mq && mq.matches ? 'none' : '';
        } else if (!raf) {
          canvas.style.display = '';
          last = 0;
          raf = requestAnimationFrame(frame);
        }
      }

      resize();
      window.addEventListener('resize', function () { clearTimeout(resizeT); resizeT = setTimeout(resize, 150); });
      document.addEventListener('visibilitychange', run);
      if (mq) { if (mq.addEventListener) mq.addEventListener('change', run); else if (mq.addListener) mq.addListener(run); }
      run();
    }
  };
})();
