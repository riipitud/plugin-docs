/* The title picture: product images behind a turning sunburst.

   The stripes are flat triangles on one canvas. They turn slowly clockwise.
   Every few seconds they widen until they meet, the image behind them is
   swapped, and they open again. The characters react to it.

   To add an image, copy one of the <picture> elements in index.html. */
(function () {
  'use strict';

  /* ---------- easy things to change ---------- */

  var STRIPES = 16;      // must be even, the two colours alternate
  var SHOW = 6.5;        // seconds an image stays open
  var MOVE = 1.15;       // seconds to close or to open
  var TURN = 0.045;      // turning speed

  var hero = document.querySelector('.hero');
  var canvas = document.getElementById('stripes');
  var ctx = canvas && canvas.getContext('2d');
  if (!hero || !ctx) return;

  var pictures = [].slice.call(hero.querySelectorAll('.pictures picture'));
  var pilot = hero.querySelector('.pilot'), fox = hero.querySelector('.fox');
  hero.classList.add('has-js');

  /* ---------- stripes ---------- */

  var W = 0, H = 0, cx = 0, cy = 0, colours = [];
  var angle = 0.13, shut = 1;                     // shut: 0 is open, 1 is a full sunburst

  // unevenly cut, so it doesn't look like clip art
  var cut = [];
  for (var i = 0; i < STRIPES; i++) {
    cut.push({ off: Math.sin(i * 7.3) * 0.055, half: 0.041 + 0.020 * Math.abs(Math.sin(i * 3.1 + 1)) });
  }

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = canvas.width = Math.round(canvas.clientWidth * dpr);
    H = canvas.height = Math.round(canvas.clientHeight * dpr);
    cx = W / 2; cy = H * 1.02;
    colours = [['#f59a4a', '#c96a3f', '#2b6a62'], ['#dc6a36', '#7c3f30', '#123f3e']].map(function (c) {
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(H * 1.05, W * 0.42));
      g.addColorStop(0.1, c[0]); g.addColorStop(0.42, c[1]); g.addColorStop(0.86, c[2]);
      return g;
    });
    draw();
  }

  function draw() {
    var step = Math.PI * 2 / STRIPES, far = Math.hypot(W / 2, H) * 1.06, bend = 0.035;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < STRIPES; i++) {
      var c = cut[i], mid = angle + (i + c.off * 2.2 * (1 - shut)) * step;
      var half = c.half + (step / 2 + 0.004 - c.half) * shut;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(cx + Math.cos(mid - half - bend) * far * 0.5, cy + Math.sin(mid - half - bend) * far * 0.5,
        cx + Math.cos(mid - half) * far, cy + Math.sin(mid - half) * far);
      ctx.lineTo(cx + Math.cos(mid) * far * 1.04, cy + Math.sin(mid) * far * 1.04);
      ctx.lineTo(cx + Math.cos(mid + half) * far, cy + Math.sin(mid + half) * far);
      ctx.quadraticCurveTo(cx + Math.cos(mid + half - bend) * far * 0.5, cy + Math.sin(mid + half - bend) * far * 0.5, cx, cy);
      ctx.fillStyle = colours[i % 2];
      ctx.fill();
    }
  }

  /* ---------- characters ---------- */

  function face(who, name) {
    if (who.dataset.face === name) return;
    who.dataset.face = name;
  }
  function faces(name) { face(pilot, name); face(fox, name); }

  function blinkLater(who) {
    setTimeout(function () {
      if (!paused && who.dataset.face === 'look') {
        face(who, 'blink');
        setTimeout(function () { if (who.dataset.face === 'blink') face(who, 'look'); }, 140);
      }
      blinkLater(who);
    }, 1800 + Math.random() * 3200);
  }

  /* ---------- images ---------- */

  var now = 0;

  function load(i) {
    var img = pictures[i].querySelector('img');
    pictures[i].classList.add('near');            // starts the download
    if (!img.ready) {
      img.ready = false;
      var done = function () { img.ready = true; };
      if (img.decode) img.decode().then(done, done); else done();
    }
    return img;
  }

  function show(i) {
    pictures[now].classList.remove('on');
    now = i;
    pictures[now].classList.add('on');
    hero.dataset.light = pictures[now].dataset.light;
    load((now + 1) % pictures.length);
  }

  /* ---------- timeline ---------- */

  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var paused = calm, visible = true, raf = 0, last = 0;
  var state = 'shut', clock = 0, next = 0;

  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function go(s) { state = s; clock = 0; }

  function frame(t) {
    raf = 0;
    if (paused || !visible) return;
    var dt = Math.min(last ? t - last : 16, 50) / 1000;
    last = t;
    clock += dt;

    if (state === 'open') {
      if (clock > 1.7 && clock < 2) faces('look');
      if (clock > SHOW - 1.3 && clock < SHOW - 1) faces('happy');
      if (clock > SHOW) { next = (now + 1) % pictures.length; load(next); go('closing'); }
    } else if (state === 'closing') {
      shut = ease(Math.min(clock / MOVE, 1));
      if (clock >= MOVE) { faces('blink'); go('shut'); }
    } else if (state === 'shut') {
      // stay a sunburst until the next image has arrived
      if (clock > 0.35 && load(next).ready) { show(next); go('opening'); }
    } else if (state === 'opening') {
      shut = 1 - ease(Math.min(clock / MOVE, 1));
      if (clock > MOVE * 0.45) faces('wow');
      if (clock >= MOVE) go('open');
    }

    angle += dt * (TURN + 0.42 * Math.sin(shut * Math.PI));
    draw();
    raf = requestAnimationFrame(frame);
  }

  function start() { if (!raf && !paused && visible) { last = 0; raf = requestAnimationFrame(frame); } }

  /* ---------- buttons ---------- */

  var pause = document.getElementById('pause');
  function label() { pause.textContent = paused ? 'Play' : 'Pause'; hero.classList.toggle('is-paused', paused); }
  pause.addEventListener('click', function () { paused = !paused; label(); start(); });

  document.getElementById('next').addEventListener('click', function () {
    if (paused) {                                 // no movement, just the next image
      var i = (now + 1) % pictures.length;
      load(i); show(i); shut = 0; go('open'); faces('look'); draw();
    } else if (state === 'open') { next = (now + 1) % pictures.length; load(next); go('closing'); }
  });

  window.addEventListener('resize', resize);
  new IntersectionObserver(function (e) { visible = e[0].isIntersecting; start(); }).observe(hero);

  label();
  load(0);
  if (paused) { shut = 0; show(0); go('open'); }
  resize();
  start();
  blinkLater(pilot);
  blinkLater(fox);
})();
