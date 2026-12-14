/* Kaïra : le paysage vit. Seuls bougent l'eau, les feuillages des arbres et les hibiscus ;
   herbes, feuilles du premier plan, ciel et collines restent fixes. */
(function () {
  'use strict';
  var ART = window.KAIRA_ART;
  var sec = document.getElementById('histoire'), img = document.getElementById('storyImg');
  if (!sec || !ART || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var cv = document.createElement('canvas'); cv.className = 'story-fx'; cv.setAttribute('aria-hidden', 'true');
  var gl = cv.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
  if (!gl) return;

  var VS = 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; v.y = 1. - v.y; gl_Position = vec4(p, 0., 1.); }';
  var FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'varying vec2 v; uniform sampler2D img, mask, fond, cut; uniform float t, align, aspect; uniform vec2 scale, piv[6]; uniform float ph[6];',
    'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }',
    /* bruit étiré dans le sens du courant */
    'float streak(vec2 uv, vec2 dir, float ph, float d){',
    '  vec2 p = uv - dir * ph * mix(.03, .14, d), e = dir * mix(.004, .018, d); float a = 0.;',
    '  for (int i = 0; i < 4; i++) { vec2 r = p + e * float(i); a += n(vec2(r.x * aspect, r.y) * mix(260., 90., d)); }',
    '  return (a / 4. - .5) * 1.9 + .5;',
    '}',
    'void main(){',
    '  vec2 uv = vec2((v.x - .5) * scale.x + .5, (v.y - align) * scale.y + align);',
    '  vec2 m = texture2D(mask, uv).rg;',
    /* vent sur les feuillages des arbres */
    '  float gust = .55 + .45 * sin(t * .55 + uv.x * 3.) * sin(t * .31 + 1.7);',
    '  vec2 w = vec2(sin(t * 1.7 + uv.y * 14. + uv.x * 7.) * .0062 + sin(t * 4.3 + uv.x * 46. + uv.y * 31.) * .0017, sin(t * 2.2 + uv.x * 19.) * .0026) * m.g * gust;',
    /* eau : le courant suit les méandres et s'accélère en approchant */
    '  float th = (texture2D(mask, uv).b * 255. - 128.) / 127. * 1.5708;',
    '  vec2 dir = vec2(sin(th) / aspect, cos(th));',
    '  float d = clamp((uv.y - .61) / .28, 0., 1.);',
    '  float z = log(max(uv.y - .595, .006));',
    '  float len = mix(.012, .06, d);',
    '  float p1 = fract(t * .55), p2 = fract(t * .55 + .5), k = abs(p1 * 2. - 1.);',
    '  vec2 side = vec2(sin(z * 46. - t * 4.2 + uv.x * 23.) * .0022, sin(z * 30. - t * 3.4 + uv.x * 61.) * .0012) * m.r * (.3 + d);',
    '  vec2 q1 = uv - dir * (p1 - .5) * len * m.r + side, q2 = uv - dir * (p2 - .5) * len * m.r + side;',
    /* aucun pixel de berge ne doit être entraîné dans l'eau */
    '  q1 = mix(uv, q1, step(.5, texture2D(mask, q1).r)); q2 = mix(uv, q2, step(.5, texture2D(mask, q2).r));',
    '  vec3 c = texture2D(fond, uv + w).rgb;',
    '  vec3 water = mix(texture2D(fond, q1).rgb, texture2D(fond, q2).rgb, k);',
    '  c = mix(c, water, smoothstep(.05, .6, m.r));',
    /* filets de lumière emportés par le courant */
    '  float s = mix(streak(uv, dir, p1, d), streak(uv + .37, dir, p2, d), k);',
    '  c += vec3(1., .8, .36) * smoothstep(.56, .8, s) * m.r * (.22 + .5 * c.r);',
    '  c *= 1. - smoothstep(.56, .8, 1. - s) * m.r * .16;',
    /* hibiscus : chaque fleur entière balance sur sa tige, les feuilles derrière ne bougent pas */
    '  for (int i = 0; i < 6; i++) {',
    '    float a = sin(t * 1.25 + ph[i]) * .038 + sin(t * 2.9 + ph[i] * 2.) * .011;',
    '    vec2 o = (uv - piv[i]) * vec2(aspect, 1.);',
    '    vec2 q = piv[i] + vec2(cos(a) * o.x + sin(a) * o.y, cos(a) * o.y - sin(a) * o.x) / vec2(aspect, 1.);',
    '    vec2 f = texture2D(cut, q).rg;',
    '    if (abs(f.g * 255. - float(i + 1) * 40.) < 12.) c = mix(c, texture2D(img, q).rgb, f.r);',
    '  }',
    '  gl_FragColor = vec4(c, 1.);',
    '}'
  ].join('\n');

  function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  var prog, uT, uScale, uAlign, uAspect;
  try {
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
  } catch (e) { console.warn('paysage animé indisponible', e); return; }
  var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  uT = gl.getUniformLocation(prog, 't'); uScale = gl.getUniformLocation(prog, 'scale'); uAlign = gl.getUniformLocation(prog, 'align'); uAspect = gl.getUniformLocation(prog, 'aspect');
  gl.uniform1i(gl.getUniformLocation(prog, 'img'), 0); gl.uniform1i(gl.getUniformLocation(prog, 'mask'), 1);
  gl.uniform1i(gl.getUniformLocation(prog, 'fond'), 2); gl.uniform1i(gl.getUniformLocation(prog, 'cut'), 3);

  function texture(unit, im) {
    var x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
  }

  var PACE = .45;   // vitesse de l'eau, du vent et des fleurs (1 = l'ancienne allure)
  var portrait = window.matchMedia('(orientation: portrait)'), ready = false, seen = false, key = '', iw = 1, ih = 1, run = 0;
  function size() {
    var w = img.clientWidth, h = img.clientHeight; if (!w || !h) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform1f(uAlign, portrait.matches ? 1 : .5); gl.uniform1f(uAspect, iw / ih);
    var box = w / h, pic = iw / ih;                        // même recadrage que l'image en « cover »
    gl.uniform2f(uScale, box > pic ? 1 : box / pic, box > pic ? pic / box : 1);
  }
  /* les images du paysage pèsent leur poids : on ne les lit qu'à l'approche, pour la bonne orientation.
     Une balise <script> (et non fetch) pour que le site marche aussi en double-cliquant sur index.html. */
  var asked = {};
  function fetchArt(want, then) {
    if (ART[want]) { then(); return; }
    if (asked[want]) return;
    var s = asked[want] = document.createElement('script');
    s.src = 'js/donnees/' + want + '.js'; s.onload = then; s.onerror = function () { asked[want] = null; };
    document.head.appendChild(s);
  }
  function load() {
    var want = portrait.matches ? 'paysage-portrait' : 'paysage';
    if (want === key) { size(); return; }
    if (!ART[want]) { fetchArt(want, load); return; }
    key = want; ready = false;
    var srcs = [want, 'mask-' + want, 'fond-' + want, 'fleurs-' + want], ims = [], n = 0;
    var done = function () {
      if (++n < srcs.length || want !== key) return;
      iw = ims[0].width; ih = ims[0].height;
      var piv = new Float32Array(12), ph = new Float32Array(6);
      piv.fill(-9);
      (ART['pivots-' + want] || []).forEach(function (f, i) { piv[i * 2] = f.px; piv[i * 2 + 1] = f.py; ph[i] = f.ph; });
      gl.uniform2fv(gl.getUniformLocation(prog, 'piv[0]'), piv); gl.uniform1fv(gl.getUniformLocation(prog, 'ph[0]'), ph);
      (function upload(unit) {
        if (want !== key) return;
        texture(unit, ims[unit]);
        if (unit < ims.length - 1) { setTimeout(function () { upload(unit + 1); }, 60); return; }
        size(); ready = true; loop();
      })(0);
    };
    srcs.forEach(function (id, i) { ims[i] = new Image(); ims[i].src = ART[id]; ims[i].decode().then(done, function () {}); });
  }
  function loop() {
    cancelAnimationFrame(run);
    var last = 0;
    (function frame(now) {
      if (!ready || !seen || document.hidden) return;
      run = requestAnimationFrame(frame);
      if (now - last < 30) return;                 // 30 images par seconde suffisent à un mouvement lent
      last = now;
      gl.uniform1f(uT, (now || 0) / 1000 * PACE % 3600); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!cv.classList.contains('on')) cv.classList.add('on');
    })(performance.now());
  }
  img.parentNode.parentNode.insertBefore(cv, img.parentNode.nextSibling);
  new IntersectionObserver(function (en) { seen = en[0].isIntersecting; if (seen) { load(); loop(); } }, { rootMargin: '1200px' }).observe(sec);
  /* une fois le site ouvert, on prépare le paysage quand la page est immobile depuis un moment,
     pour que rien ne se fige en plein défilement ni à l'arrivée sur le paysage */
  var quiet;
  function later() {
    clearTimeout(quiet);
    quiet = setTimeout(function () { window.removeEventListener('scroll', later); if (!ready) load(); }, 1800);
  }
  document.addEventListener('kaira:thumbs', function () { window.addEventListener('scroll', later, { passive: true }); later(); });
  var width = window.innerWidth;
  window.addEventListener('resize', function () {
    if (!seen) return;
    if (window.innerWidth === width && ready) { if (cv.clientHeight && Math.abs(cv.clientHeight - img.clientHeight) < 2) return; }
    width = window.innerWidth; load();
  });
  document.addEventListener('visibilitychange', loop);
})();
