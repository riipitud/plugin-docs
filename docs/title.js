/* The animated title scene.

   1. scene    a flat drawing: rotating sunburst, hill, the two characters
   2. bloom    the bright parts are shrunk step by step and added back up
   3. final    flares, halation, colour fringes, grain and vignette on top

   It is a small WebGL2 imitation of the effects, not the plugin.
   If WebGL2 isn't there, the still image behind the canvas stays visible. */
(function () {
  'use strict';

  var hero = document.querySelector('.hero');
  var canvas = document.getElementById('scene');
  if (!hero || !canvas) return;

  var gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) {
    hero.classList.add('no-webgl');
    return;
  }

  /* ---------- things worth playing with ---------- */

  var SPIN = 0.055;          // sunburst speed, radians per second, clockwise
  var RAYS = 17;             // number of stripes
  var LEVELS = 6;            // how many times the bloom is halved
  var EFFECTS = ['bloom', 'flares', 'halation', 'fringe', 'grain', 'vignette'];

  /* ---------- shaders ---------- */

  var VERT = '#version 300 es\n' +
    'in vec2 a; out vec2 uv; void main(){ uv = a*.5+.5; gl_Position = vec4(a,0.,1.); }';

  var HEAD = '#version 300 es\nprecision highp float; in vec2 uv; out vec4 o;\n' +
    'float hash(float n){ return fract(sin(n*127.1)*43758.5453); }\n' +
    'float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }\n' +
    'vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }\n';

  var SCENE = HEAD + `
uniform vec2 res; uniform vec2 sun; uniform float spin, boil, rays;
uniform sampler2D pilot, fox;
uniform vec4 pilotAt, foxAt;     // x, height, squash, turn
uniform float hill, sunR, spread;

float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x), mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x), f.y); }

float ground(float x){ return hill + .045*cos(x*1.45) + .0035*sin(x*31.) + .003*sin(x*13.+2.); }

// one character, standing with its feet at (at.x, base)
vec4 stand(sampler2D t, vec2 p, vec4 at, float aspect, float base){
  vec2 q = vec2((p.x-at.x)/(at.y*aspect*max(at.w,.02)*(2.-at.z)), (p.y-base)/(at.y*at.z));
  q += (vec2(noise(q*9.+boil*17.), noise(q*9.+40.+boil*23.))-.5)*.0055;   // the line "boils" like hand-drawn frames
  q.x += .5;
  if (q.x<0.||q.x>1.||q.y<0.||q.y>1.) return vec4(0);
  return texture(t, vec2(q.x, 1.-q.y));
}

void main(){
  float A = res.x/res.y, px = 1./res.y;
  vec2 p = vec2((uv.x-.5)*A, uv.y);
  vec2 d = p-sun; float r = length(d);

  // sunburst. The stripes are cut unevenly on purpose
  float f = (atan(d.y,d.x)+spin)/6.2831853*rays;
  f += .035*sin(r*7.+floor(f)*2.);
  float id = mod(floor(f), rays), h = hash(id+3.);
  float w = .235+.075*(h-.5)*2.;
  float aa = rays/(6.2831853*max(r,.02))*px;
  float ray = smoothstep(aa,-aa, abs(fract(f)-.5+.08*(hash(id+9.)-.5))-w);

  float t = 1.-exp(-max(r/spread-.1,0.)*2.1);
  vec3 lit  = mix(vec3(.99,.66,.30), mix(vec3(.80,.42,.24), vec3(.115,.40,.375), smoothstep(.30,.78,t)), smoothstep(.0,.42,t));
  vec3 dark = mix(vec3(.94,.50,.22), mix(vec3(.56,.27,.19), vec3(.062,.245,.24), smoothstep(.26,.72,t)), smoothstep(.0,.36,t));
  vec3 c = mix(dark, lit, ray);
  float e = 0.;

  // the sun, a slightly wobbly disc
  float a = atan(d.y,d.x), R = sunR*(1.+.009*sin(a*4.+boil*2.)+.005*sin(a*9.-boil*3.));
  float disc = smoothstep(px,-px, r-R);
  c = mix(c, vec3(1.,.79,.42), disc); e = disc;

  // hill
  float g = ground(p.x), below = smoothstep(px,-px, p.y-g);
  vec3 soil = vec3(.047,.115,.112);
  float rim = smoothstep(.016,.0, g-p.y)*exp(-abs(p.x-sun.x)*2.6);
  vec3 hc = mix(soil, vec3(.93,.48,.20), rim);
  // long shadows running away from the sun
  for (int i=0;i<2;i++){
    vec4 at = i==0?pilotAt:foxAt; float base = ground(at.x)-.012;
    float dy = base-p.y; if (dy<0.) continue;
    float lean = clamp((at.x-sun.x)*3.2,-3.,3.);
    vec2 q = vec2(p.x-dy*lean, base+dy*2.6);
    float s = i==0 ? stand(pilot,q,at,1.2177,base).a : stand(fox,q,at,1.4539,base).a;
    hc = mix(hc, soil*.45, s*.85*smoothstep(.14,.0,dy));
  }
  c = mix(c, hc, below); e *= 1.-below;

  // characters, lit from the side the sun is on
  for (int i=0;i<2;i++){
    vec4 at = i==0?pilotAt:foxAt; float asp = i==0?1.2177:1.4539, base = ground(at.x)-.012;
    vec4 s = i==0 ? stand(pilot,p,at,asp,base) : stand(fox,p,at,asp,base);
    if (s.a<=0.) continue;
    float side = clamp((p.x-at.x)*sign(sun.x-at.x)/(at.y*.5),-1.,1.);
    float near = exp(-abs(sun.x-at.x)*.9);
    vec3 light = mix(vec3(.60,.72,.74), vec3(1.06,.97,.84), smoothstep(-.9,.7,side));
    light = mix(vec3(.78,.86,.86), light, .55+.45*near);
    // the stripe on the goggles catches the light
    float glint = i==0 ? smoothstep(.085,.03,distance(s.rgb,vec3(.925,.757,.576)))*step(base+at.y*.72,p.y) : 0.;
    c = mix(c, mix(s.rgb*light, vec3(1.,.93,.78), glint), s.a);
    e = mix(e, glint*.55*near, s.a);
  }
  o = vec4(c, e);
}`;

  // first step also picks out the bright parts
  var DOWN = HEAD + `
uniform sampler2D src; uniform vec2 px; uniform float first;
vec3 g(vec2 q){ vec4 s=texture(src,q); return first>.5 ? lin(s.rgb)*s.a*7. : s.rgb; }
void main(){ vec3 c = g(uv)*4.;
  c += g(uv+px*vec2(-1,-1))+g(uv+px*vec2(1,-1))+g(uv+px*vec2(-1,1))+g(uv+px*vec2(1,1));
  o = vec4(c/8.,1.); }`;

  var UP = HEAD + `
uniform sampler2D src; uniform vec2 px; uniform float gain;
void main(){ vec3 c = vec3(0);
  c += (texture(src,uv+px*vec2(-1,0)).rgb+texture(src,uv+px*vec2(1,0)).rgb+texture(src,uv+px*vec2(0,-1)).rgb+texture(src,uv+px*vec2(0,1)).rgb)*2.;
  c += texture(src,uv+px*vec2(-1,-1)).rgb+texture(src,uv+px*vec2(1,-1)).rgb+texture(src,uv+px*vec2(-1,1)).rgb+texture(src,uv+px*vec2(1,1)).rgb;
  c += texture(src,uv).rgb*4.;
  o = vec4(c/16.*gain,1.); }`;

  var FINAL = HEAD + `
uniform sampler2D scene, bloom, wide; uniform vec2 res, sun; uniform float frame, sunR;
uniform float bloomOn, flaresOn, halationOn, fringeOn, grainOn, vignetteOn;

// one ghost: a soft six-sided disc with a brighter edge, on the line from the sun through the centre
float hexagon(vec2 p, float size){
  p = abs(p); float d = max(p.x*.866+p.y*.5, p.y)/size;
  d = mix(d, length(p)/size, .45);
  return smoothstep(1.03,.94,d)*(.55+.75*smoothstep(.55,1.,d));
}
vec3 ghost(vec2 p, vec2 axis, float at, float size, vec3 tint){
  vec2 q = p-axis*at;
  return tint*vec3(hexagon(q,size*1.03), hexagon(q,size), hexagon(q,size*.97));
}

void main(){
  float A = res.x/res.y; vec2 c = uv-.5;

  // colour fringes: three samples per channel so they smear instead of splitting
  vec2 off = c*dot(c,c)*.030*fringeOn;
  vec3 col = vec3(0);
  for (int i=0;i<3;i++){ float s=float(i)/2.;
    col.r += lin(texture(scene,uv-off*mix(.35,1.,s)).rgb).r;
    col.g += lin(texture(scene,uv+off*mix(-.25,.25,s)).rgb).g;
    col.b += lin(texture(scene,uv+off*mix(.35,1.,s)).rgb).b; }
  col /= 3.;
  col += lin(texture(scene,uv).rgb)*texture(scene,uv).a*.55*max(bloomOn,flaresOn);

  col += texture(bloom,uv).rgb*.052*bloomOn;
  col += texture(wide,uv).rgb*vec3(1.,.16,.03)*.15*halationOn;

  // flares: mirrored copies of the bright parts, a ring, a star and a thin streak
  vec3 fl = vec3(0);
  vec2 sc = vec2(c.x*A,c.y), axis = -vec2(sun.x,sun.y-.5);
  fl += ghost(sc,axis,-.42,.030,vec3(1.,.55,.22))*.16;
  fl += ghost(sc,axis, .30,.018,vec3(.35,.95,.70))*.20;
  fl += ghost(sc,axis, .55,.052,vec3(.20,.75,.62))*.085;
  fl += ghost(sc,axis, .86,.085,vec3(1.,.50,.24))*.050;
  fl += ghost(sc,axis,1.22,.034,vec3(.95,.40,.24))*.12;
  vec2 p = vec2(c.x*A,uv.y)-sun; float r = length(p)*.118/sunR, an = atan(p.y,p.x);
  float star = pow(abs(cos(an*3.+.35)),90.)*exp(-r*7.)+pow(abs(cos(an*5.-.2)),160.)*exp(-r*9.)*.6;
  float above = texture(scene,vec2(sun.x/A+.5,sun.y+.05)).a;
  fl += vec3(1.,.72,.42)*star*.8*above*smoothstep(.09,.17,r);
  fl += vec3(1.,.50,.22)*exp(-abs(p.y-.03)*150.)*exp(-abs(p.x)*2.1)*.30*above;
  col += fl*flaresOn;

  float v = smoothstep(1.12,.28,length(c*vec2(1.25,1.12)));
  col *= mix(1.,mix(.30,1.,v),vignetteOn);

  // leave the drawing's own colours alone and only roll off what is too bright
  col += max(max(col.r,col.g)-.95,0.)*vec3(.2,.35,1.);        // very bright turns white, not yellow
  col = mix(col, 1.-exp(-(col-.72)/.28)*.28, step(.72,col));
  vec3 s = pow(max(col,0.),vec3(1./2.2));

  float n = hash2(floor(gl_FragCoord.xy)+frame*vec2(17.3,9.1))-.5;
  float lum = dot(s,vec3(.3,.59,.11));
  s += n*.115*grainOn*(.35+.65*sqrt(max(lum,0.)))*(1.-lum*.55);

  // settle into the flat colour of the section below
  s = mix(vec3(.047,.115,.112), s, smoothstep(.0,.07,uv.y));
  o = vec4(s,1.);
}`;

  function program(fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]].forEach(function (d) {
      var s = gl.createShader(d[0]);
      gl.shaderSource(s, d[1]);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var name = gl.getActiveUniform(p, i).name;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p: p, u: u };
  }

  var P;
  try {
    P = { scene: program(SCENE), down: program(DOWN), up: program(UP), final: program(FINAL) };
  } catch (err) {
    hero.classList.add('no-webgl');
    return;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  /* ---------- textures ---------- */

  function target(w, h, half) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t: t, f: f, w: w, h: h };
  }

  function free(r) { if (r) { gl.deleteTexture(r.t); gl.deleteFramebuffer(r.f); } }

  function sprite(name) {
    return new Promise(function (ok, fail) {
      var img = new Image();
      img.onload = function () {
        var t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        ok([name, t]);
      };
      img.onerror = fail;
      img.src = window.TITLE_ART[name];
    });
  }

  var W = 0, H = 0, quality = 1, sceneRT, downs = [], ups = [];

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5) * quality;
    var w = Math.max(2, Math.round(canvas.clientWidth * dpr));
    var h = Math.max(2, Math.round(canvas.clientHeight * dpr));
    if (w === W && h === H) return;
    W = canvas.width = w; H = canvas.height = h;
    free(sceneRT); downs.concat(ups).forEach(free);
    sceneRT = target(W, H, false);
    downs = []; ups = [];
    for (var i = 1; i <= LEVELS; i++) {
      var lw = Math.max(1, W >> i), lh = Math.max(1, H >> i);
      downs.push(target(lw, lh, true));
      if (i < LEVELS) ups.push(target(lw, lh, true));
    }
  }

  /* ---------- drawing ---------- */

  function pass(pr, out, textures, values) {
    gl.useProgram(pr.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null);
    gl.viewport(0, 0, out ? out.w : W, out ? out.h : H);
    var i = 0, k;
    for (k in textures) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, textures[k]);
      gl.uniform1i(pr.u[k], i++);
    }
    for (k in values) {
      var v = values[k];
      if (typeof v === 'number') gl.uniform1f(pr.u[k], v);
      else if (v.length === 2) gl.uniform2fv(pr.u[k], v);
      else gl.uniform4fv(pr.u[k], v);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  var want = {}, amount = {};
  EFFECTS.forEach(function (e) { want[e] = 0; amount[e] = 0; });

  var tex = {}, time = 0, sunX = 0, pointer = null;
  var cast = {
    pilot: { faces: 'right', turn: 1, blink: 2.5, phase: 0 },
    fox: { faces: 'left', turn: 1, blink: 4, phase: 1.7 }
  };

  function act(who, x, dt) {
    // look at the sun; turning is a quick squash through the middle
    var side = sunX > x ? 'right' : 'left';
    if (side !== who.faces) {
      who.turn -= dt * 9;
      if (who.turn <= 0.08) { who.faces = side; who.turn = 0.08; }
    } else if (who.turn < 1) who.turn = Math.min(1, who.turn + dt * 9);
    who.blink -= dt;
    if (who.blink < -0.13) who.blink = 2 + Math.random() * 4;
  }

  function frameFor(name, who) {
    var blink = tex[name + '-' + who.faces + '-blink'];
    return who.blink < 0 && blink ? blink : tex[name + '-' + who.faces];
  }

  function draw(dt) {
    resize();
    time += dt;
    var A = W / H;

    var reach = Math.min(A * 0.44, 0.95);
    var goal = pointer === null ? Math.sin(time * 0.16) * Math.min(A * 0.13, 0.2) : pointer * reach;
    sunX += (goal - sunX) * (1 - Math.exp(-dt * (pointer === null ? 0.9 : 3.2)));

    EFFECTS.forEach(function (e) {
      amount[e] += (want[e] - amount[e]) * (dt === 0 ? 1 : 1 - Math.exp(-dt * 6));
    });

    var size = Math.min(0.285, 0.065 + A * 0.118);
    var pilotX = -Math.min(A / 2 - size * 0.7, 0.68);
    var foxX = Math.min(A / 2 - size * 1.05, 0.6);
    act(cast.pilot, pilotX, dt);
    act(cast.fox, foxX, dt);

    var hill = A < 0.8 ? 0.17 : 0.135;
    var sun = [sunX, hill + 0.045 * Math.cos(sunX * 1.45) + Math.min(0.035, A * 0.05)];
    var sunR = Math.min(0.118, A * 0.17);
    var beat = Math.floor(time * 12) / 12;       // breathe in steps, like animation on twos
    function breathe(p) { return 1 + 0.013 * Math.sin((beat + p) * 2.6); }

    pass(P.scene, sceneRT, { pilot: frameFor('pilot', cast.pilot), fox: frameFor('fox', cast.fox) }, {
      res: [W, H], sun: sun, spin: time * SPIN, rays: RAYS, hill: hill,
      sunR: sunR, spread: Math.min(1, Math.max(0.5, A / 1.3)),
      boil: Math.floor(time * 5) % 7,
      pilotAt: [pilotX, size, breathe(cast.pilot.phase), cast.pilot.turn],
      foxAt: [foxX, size * 1.4, breathe(cast.fox.phase), cast.fox.turn]
    });

    var i, from = sceneRT;
    for (i = 0; i < LEVELS; i++) {
      pass(P.down, downs[i], { src: from.t }, { px: [0.75 / from.w * 2, 0.75 / from.h * 2], first: i === 0 ? 1 : 0 });
      from = downs[i];
    }
    for (i = LEVELS - 2; i >= 0; i--) {
      pass(P.up, ups[i], { src: downs[i].t }, { px: [0.5 / downs[i].w, 0.5 / downs[i].h], gain: 0.55 });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      pass(P.up, ups[i], { src: from.t }, { px: [1 / from.w, 1 / from.h], gain: 1.0 });
      gl.disable(gl.BLEND);
      from = ups[i];
    }

    pass(P.final, null, { scene: sceneRT.t, bloom: ups[0].t, wide: ups[3].t }, {
      res: [W, H], sun: sun, sunR: sunR, frame: Math.floor(time * 24) % 97,
      bloomOn: amount.bloom, flaresOn: amount.flares, halationOn: amount.halation,
      fringeOn: amount.fringe, grainOn: amount.grain, vignetteOn: amount.vignette
    });
  }

  /* ---------- running ---------- */

  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var paused = calm.matches, visible = true, raf = 0, last = 0, slow = 0, seen = 0;

  function loop(now) {
    raf = 0;
    if (paused || !visible) return;
    var ms = last ? now - last : 16;
    last = now;
    draw(Math.min(ms, 60) / 1000);
    // drop the resolution if this computer can't keep up
    if (++seen > 20) { slow = slow * 0.95 + ms * 0.05; if (slow > 30 && quality > 0.45) { quality *= 0.75; slow = 16; seen = 0; } }
    raf = requestAnimationFrame(loop);
  }

  function start() { if (!raf && !paused && visible) { last = 0; raf = requestAnimationFrame(loop); } }
  function still() { if (paused && tex['fox-left']) draw(0); }

  /* ---------- buttons ---------- */

  var buttons = [].slice.call(document.querySelectorAll('[data-effect]'));
  var touched = false;

  function set(name, on) {
    want[name] = on ? 1 : 0;
    buttons.forEach(function (b) { if (b.dataset.effect === name) b.setAttribute('aria-pressed', on); });
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      touched = true;
      set(b.dataset.effect, !want[b.dataset.effect]);
      still();
    });
  });

  var pause = document.getElementById('pause');
  function label() { pause.textContent = paused ? 'Play' : 'Pause'; }
  pause.addEventListener('click', function () { paused = !paused; label(); start(); });
  label();

  hero.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    pointer = (e.clientX / window.innerWidth - 0.5) * 2;
  });
  hero.addEventListener('pointerleave', function () { pointer = null; });
  window.addEventListener('resize', still);
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; start(); }).observe(hero);
  canvas.addEventListener('webglcontextlost', function () { paused = true; hero.classList.add('no-webgl'); });

  Promise.all(['pilot-right', 'pilot-left', 'fox-right', 'fox-left'].map(sprite)).then(function (list) {
    list.forEach(function (l) { tex[l[0]] = l[1]; });
    hero.classList.add('is-running');
    if (paused) { EFFECTS.forEach(function (e) { set(e, true); }); still(); }
    else {
      start();
      // starts as a flat drawing, then the effects come on one after another
      EFFECTS.forEach(function (e, i) { setTimeout(function () { if (!touched) set(e, true); }, 1100 + i * 420); });
    }
    ['pilot-right-blink', 'pilot-left-blink', 'fox-left-blink'].forEach(function (n) {
      sprite(n).then(function (l) { tex[l[0]] = l[1]; }, function () {});
    });
  }, function () { hero.classList.add('no-webgl'); });
})();
