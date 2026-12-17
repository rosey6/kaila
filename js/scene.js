/* Kaïra : la scène 3D (canettes, ronde, plongée), l'introduction et le menu. */
(function () {
  'use strict';
  var D = window.KAIRA_DATA, ART = window.KAIRA_ART;
  var F = [
    { id: 'bissap', name: 'Bissap', story: 'Infusion de fleurs d’hibiscus, acidulée et fraîche.', c: '#c81453', d: '#5c0630' },
    { id: 'gingembre', name: 'Gingembre', story: 'Gingembre frais, piquant en bouche.', c: '#ee7a0c', d: '#7a2a04' },
    { id: 'bouye', name: 'Bouye', story: 'Le fruit du baobab, doux et un peu acidulé.', c: '#0e9a94', d: '#043f46' },
    { id: 'tamarin', name: 'Tamarin', story: 'Le tamarin, à la fois acide et sucré.', c: '#b84a1e', d: '#4d1606' },
    { id: 'ananas-menthe', name: 'Ananas menthe', story: 'Ananas mûr et feuilles de menthe.', c: '#5f9e12', d: '#1f4206' },
    { id: 'citron-gingembre', name: 'Citron gingembre', story: 'Citron pour l’acidité, gingembre pour le piquant.', c: '#d9a400', d: '#6b4300' }
  ];
  /* ce qu'on voit quand la canette se décompose : [numéro de l'image, légende] */
  var PARTS = { 'bissap': [[0, 'Fleur d’hibiscus'], [3, 'Feuille d’hibiscus']], 'gingembre': [[0, 'Gingembre frais'], [3, 'Rondelle de gingembre']],
    'bouye': [[0, 'Pulpe de bouye'], [2, 'Fruit du baobab']], 'tamarin': [[0, 'Pulpe de tamarin'], [2, 'Gousse de tamarin']],
    'ananas-menthe': [[0, 'Ananas'], [4, 'Menthe']], 'citron-gingembre': [[1, 'Citron'], [0, 'Gingembre']] };
  function mix(a, b, t) {
    var A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), c = 0;
    [16, 8, 0].forEach(function (sh) { var x = (A >> sh) & 255, y = (B >> sh) & 255; c |= Math.round(x + (y - x) * t) << sh; });
    return '#' + ('000000' + c.toString(16)).slice(-6);
  }
  /* teintes claires : fond de la saveur, et son nom en filigrane */
  var CUTS = { 'citron-gingembre': 2, 'ananas-menthe': 2 };      // nombre d'ingrédients à montrer à l'intérieur : la canette est coupée en (ingrédients + 1) morceaux
  F.forEach(function (f) { f.cuts = CUTS[f.id] || 1; f.pale = mix(f.c, '#fff8ee', 0.87); f.ghost = mix(f.c, f.pale, 0.8); f.parts = PARTS[f.id]; });
  window.KAIRA_FLAVOURS = F;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var smooth = function (t) { return t * t * (3 - 2 * t); };

  /* ---------- panneaux de la plongée ---------- */
  var dive = $('#dive');
  F.forEach(function (f, i) {
    var s = document.createElement('section'); s.className = 'panel'; s.dataset.i = i; s.style.setProperty('--c', f.d);
    s.innerHTML = '<div class="panel-pin"><div class="panel-copy"><h2>' + f.name.replace(' ', '<br>') + '</h2><p class="panel-story">' + f.story + '</p>' +
      '<div class="panel-buy"><button class="buy" type="button" data-pack="' + f.id + ':1"><span>Ajouter</span><b data-p1></b></button></div></div></div>';
    dive.appendChild(s);
  });

  /* ---------- décor et noms géants, préparés d'avance ---------- */
  var world = $('#world');
  var layers = F.map(function (f) {
    var i = document.createElement('i'); i.style.setProperty('--pale', f.pale);
    return world.appendChild(i);
  });
  var giants = F.map(function (f) {
    var g = document.createElement('span'); g.textContent = f.name; if (f.name.length > 10) g.className = 'long'; g.style.color = f.ghost;
    return $('#giant').appendChild(g);
  });

  /* ---------- menu plein écran ---------- */
  var menu = $('#menu'), menuBtn = $('#menuBtn');
  F.forEach(function (f, i) {
    var li = document.createElement('li'); li.style.setProperty('--i', i);
    li.innerHTML = '<button type="button" data-go="' + i + '">' + f.name + '</button>';
    var b = li.firstChild;
    var peek = function () { menu.style.setProperty('--mc', f.c); if (thumbs[i]) $('#menuCan').src = thumbs[i]; };
    b.addEventListener('mouseenter', peek); b.addEventListener('focus', peek);
    b.addEventListener('click', function () { setMenu(false); goPanel(i); });
    $('#menuList').appendChild(li);
  });
  function setMenu(open) {
    menuBtn.setAttribute('aria-expanded', open);
    document.body.classList.toggle('menu-open', open);
    if (open) { menu.hidden = false; void menu.offsetWidth; menu.classList.add('open'); if (thumbs[cur]) $('#menuCan').src = thumbs[cur]; menu.style.setProperty('--mc', F[cur].c); }
    else { menu.classList.remove('open'); setTimeout(function () { if (!menu.classList.contains('open')) menu.hidden = true; }, reduce ? 0 : 500); }
  }
  menuBtn.addEventListener('click', function () { setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'); });
  $$('.menu-links a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); menuBtn.focus(); } });
  function goPanel(i) { window.scrollTo({ top: $$('.panel')[i].offsetTop, behavior: reduce ? 'auto' : 'smooth' }); }

  /* ---------- Three.js ---------- */
  var renderer, scene, camera, ring = [], solo, thumbs = [], labelTex = [];
  var T = window.THREE;

  function dropletsNormal() {
    var W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
    var h = new Float32Array(W * H), seed = 7;
    var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (var n = 0; n < 900; n++) {
      var cx = rnd() * W, cy = rnd() * H, r = 1.5 + Math.pow(rnd(), 4) * 11;
      for (var y = Math.max(0, cy - r | 0); y < Math.min(H, cy + r + 1); y++)
        for (var x = cx - r | 0; x < cx + r + 1; x++) {
          var dx = x - cx, dy = (y - cy) * 0.82, q = 1 - (dx * dx + dy * dy) / (r * r);
          if (q > 0) { var k = y * W + ((x + W) % W); h[k] = Math.max(h[k], Math.sqrt(q) * r * 0.75); }
        }
    }
    var g = c.getContext('2d'), img = g.createImageData(W, H);
    for (var j = 0; j < H; j++) for (var i = 0; i < W; i++) {
      var nx = h[j * W + (i + W - 1) % W] - h[j * W + (i + 1) % W];
      var ny = h[Math.min(H - 1, j + 1) * W + i] - h[Math.max(0, j - 1) * W + i];
      var l = Math.sqrt(nx * nx + ny * ny + 4), p = (j * W + i) * 4;
      img.data[p] = (nx / l * 0.5 + 0.5) * 255; img.data[p + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[p + 2] = (2 / l * 0.5 + 0.5) * 255; img.data[p + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    var t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.repeat.set(2, 1); return t;
  }

  /* Habillage : illustration + LE logo (mêmes tracés que le logo validé) + lettrage dessiné de la saveur */
  function drawLabel(img, word) {
    var q = Math.min(screen.width, screen.height) < 600 ? 0.75 : 1;      // téléphone : presque moitié moins de mémoire
    var c = document.createElement('canvas'); c.width = Math.round(2048 * q); c.height = Math.round(978 * q);
    var g = c.getContext('2d'); g.scale(q, q);
    g.drawImage(img, 0, 0, 2048, 978);
    var sh = g.createRadialGradient(1024, 390, 80, 1024, 390, 590);
    sh.addColorStop(0, 'rgba(30,4,34,.86)'); sh.addColorStop(0.68, 'rgba(30,4,34,.55)'); sh.addColorStop(1, 'rgba(30,4,34,0)');
    g.fillStyle = sh; g.fillRect(380, 0, 1288, 978);
    var w = 470, s = w / 1369;
    g.save(); g.translate(1024 - w / 2, 92); g.scale(s, s);
    g.fillStyle = '#fff3e0'; D.paths.forEach(function (d) { g.fill(new Path2D(d), 'evenodd'); });
    g.fillStyle = g.strokeStyle = '#fea41d'; g.lineCap = 'round';
    D.circles.forEach(function (k) { g.beginPath(); g.arc(k[0], k[1], k[2], 0, 7); g.fill(); });
    D.rays.forEach(function (r) { g.lineWidth = r[4]; g.beginPath(); g.moveTo(r[0], r[1]); g.lineTo(r[2], r[3]); g.stroke(); });
    g.restore();
    /* le nom de la saveur est la vedette de l'étiquette */
    var k = Math.min(670 / word.width, 450 / word.height);
    var nw = word.width * k, nh = word.height * k;
    g.drawImage(word, 1024 - nw / 2, 535 - nh / 2, nw, nh);
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }

  function envMap() {
    var env = new T.Scene(); env.background = new T.Color('#6e655e');
    var panel = function (color, k, x, y, z, w, h) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    };
    panel('#fff4e0', 3.2, -6, 3, 5, 3, 10); panel('#ffffff', 2.2, 7, 1, 3, 1.4, 11); panel('#ffb45a', 1.8, 5, -2, -6, 4, 7);
    panel('#8ec6ff', 1.2, -7, -1, -4, 3, 8); panel('#fff3e0', 1.4, 0, 9, 0, 10, 10);
    var p = new T.PMREMGenerator(renderer); return p.fromScene(env, 0.02).texture;
  }

  /* Le métal n'a l'air vrai que s'il reflète du sombre et des bandes de lumière franches */
  function studioEnv() {
    var env = new T.Scene(); env.background = new T.Color('#0b0b0e');
    /* bandes verticales hautes : elles rayent le métal de clair et de sombre quand on en fait le tour */
    [[-64, 3.4, 1.3], [-24, 0.9, 0.5], [6, 0.05, 1.6], [34, 1.8, 0.45], [78, 2.6, 1.1], [120, 0.5, 2.4], [-118, 0.8, 1.8], [180, 1.2, 3]].forEach(function (p) {
      var m = new T.Mesh(new T.PlaneGeometry(p[2], 26), new T.MeshBasicMaterial({ color: new T.Color('#ffffff').multiplyScalar(p[1]), side: T.DoubleSide }));
      var a = p[0] * Math.PI / 180; m.position.set(Math.sin(a) * 9, 4, Math.cos(a) * 9); m.lookAt(0, 4, 0); env.add(m);
    });
    var cap = new T.Mesh(new T.PlaneGeometry(3, 3), new T.MeshBasicMaterial({ color: new T.Color('#ffffff').multiplyScalar(0.9), side: T.DoubleSide }));
    cap.position.set(-5, 8, 1); cap.lookAt(0, 0, 0); env.add(cap);
    var p = new T.PMREMGenerator(renderer); return p.fromScene(env, 0.004).texture;
  }

  /* brossage circulaire : de fines stries dans la rugosité */
  function brushed() {
    var c = document.createElement('canvas'); c.width = 4; c.height = 512; var g = c.getContext('2d'), seed = 11;
    for (var y = 0; y < 512; y++) { seed = (seed * 16807) % 2147483647; var v = 185 + (seed % 70); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(0, y, 4, 1); }
    var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1, 2); return t;
  }

  var geo = {}, mats = {};
  function makeCan(split) {
    var can = new T.Group();
    var mat = new T.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0.2, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.22, envMapIntensity: 0.95,
      normalMap: mats.drops, normalScale: new T.Vector2(0.5, 0.5), side: split ? T.DoubleSide : T.FrontSide
    });
    var label, bands = null, groups = null, top = new T.Group(), bottom = new T.Group();
    if (split) {                                     // trois tranches de l'étiquette, qui s'écartent à la décomposition
      groups = [new T.Group(), new T.Group(), new T.Group()];
      bands = [0, 1, 2, 3, 4, 5].map(function (b) { var m = new T.Mesh(geo.band[b], mat); m.position.y = 1.25 - 0.5 * b; return m; });
      groups.forEach(function (g) { can.add(g); }); groups[0].add(top); groups[2].add(bottom); label = bands[0];
    } else { label = new T.Mesh(geo.label, mat); label.rotation.y = Math.PI; can.add(label); can.add(top); can.add(bottom); }
    var part = function (g, m, y, z, rx, into) { var o = new T.Mesh(g, m); o.position.set(0, y || 0, z || 0); o.rotation.x = rx || 0; (into || top).add(o); return o; };
    part(geo.top, mats.alu); part(geo.bottom, mats.alu, 0, 0, 0, bottom);
    part(geo.rim, mats.rim, 1.925, 0, Math.PI / 2);
    part(geo.gap, mats.shade, 1.518, 0, Math.PI / 2);
    part(geo.lip, mats.rim, 1.549, 0, Math.PI / 2);
    part(geo.gap2, mats.shade, 1.866, 0, Math.PI / 2);
    part(geo.lid, mats.lid, 1.905);
    part(geo.ring1, mats.alu, 1.895, 0, Math.PI / 2);
    part(geo.ring2, mats.alu, -1.705, 0, Math.PI / 2, bottom);
    part(geo.tab, mats.rim, 1.942, 0.12, -Math.PI / 2);
    part(geo.rivet, mats.alu, 1.952, -0.02);
    can.userData.label = label; can.userData.groups = groups; can.userData.bands = bands; can.userData.top = top; can.userData.bottom = bottom;
    return can;
  }
  /* coupe la canette : 1 ingrédient = 2 morceaux (coupe au milieu), 2 ingrédients = 3 morceaux */
  function arrange(can, n) {
    var u = can.userData; if (u.cut === n) return; u.cut = n;
    u.bands.forEach(function (m, b) { u.groups[n === 1 ? (b < 3 ? 0 : 2) : (b < 2 ? 0 : b < 4 ? 1 : 2)].add(m); });
  }
  function setLabel(can, i) {
    if (can.userData.i === i) return;
    can.userData.i = i;
    var m = can.userData.label.material, first = !m.map;
    m.map = labelTex[i] || null; if (first) m.needsUpdate = true;      // recompiler seulement quand la première étiquette arrive
  }

  function init3d() {
    renderer = new T.WebGLRenderer({ canvas: $('#gl'), antialias: true, alpha: true, preserveDrawingBuffer: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Math.min(screen.width, screen.height) < 600 ? 1.5 : 1.75));
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    scene = new T.Scene(); scene.environment = envMap(); scene.fog = new T.Fog(new T.Color(F[0].pale), 11, 22);
    camera = new T.PerspectiveCamera(30, 1, 0.1, 60); camera.position.set(0, 0.25, 14.9);
    var key = new T.DirectionalLight(0xfff0dc, 0.9); key.position.set(-4, 5, 7); scene.add(key);
    var rim = new T.DirectionalLight(0xffb060, 1.1); rim.position.set(5, 2, -4); scene.add(rim);

    var lathe = function (pts) { return new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), 96); };
    geo.label = new T.CylinderGeometry(1, 1, 3.0, 128, 1, true);
    // épaule rétreinte, gorge, puis collerette : le profil d'une vraie canette
    geo.band = [0, 1, 2, 3, 4, 5].map(function (b) {
      var g = new T.CylinderGeometry(1, 1, 0.5, 128, 1, true), uv = g.attributes.uv;
      for (var q = 0; q < uv.count; q++) uv.setY(q, 1 - (b + (1 - uv.getY(q))) / 6);     // le sixième b de l'étiquette
      g.rotateY(Math.PI); return g;
    });
    geo.top = lathe([[1, 1.5], [0.972, 1.512], [0.972, 1.524], [0.998, 1.538], [1.003, 1.55], [1.003, 1.6], [0.994, 1.625], [0.955, 1.69], [0.9, 1.765], [0.852, 1.812], [0.835, 1.838], [0.836, 1.858], [0.872, 1.872], [0.894, 1.885], [0.897, 1.915], [0.884, 1.928]]);
    geo.bottom = lathe([[0.001, -1.57], [0.35, -1.585], [0.6, -1.63], [0.74, -1.7], [0.8, -1.745], [0.855, -1.74], [0.91, -1.69], [0.965, -1.605], [0.995, -1.54], [1.004, -1.515], [1, -1.5]]);
    geo.rim = new T.TorusGeometry(0.862, 0.032, 16, 128);
    geo.gap = new T.TorusGeometry(0.989, 0.022, 12, 128);
    geo.lip = new T.TorusGeometry(0.992, 0.017, 12, 128);
    geo.gap2 = new T.TorusGeometry(0.878, 0.021, 12, 128);
    geo.lid = lathe([[0.001, 0.0], [0.34, -0.004], [0.44, 0.012], [0.5, -0.006], [0.66, -0.012], [0.73, -0.045], [0.78, -0.05], [0.82, -0.01], [0.838, 0.028]]);
    geo.ring1 = new T.TorusGeometry(0.62, 0.012, 8, 96);
    geo.ring2 = new T.TorusGeometry(0.8, 0.022, 10, 96);
    var capsule = function (path, w, h, cy) { var r = w / 2; path.moveTo(-r, cy - h / 2 + r); path.lineTo(-r, cy + h / 2 - r); path.absarc(0, cy + h / 2 - r, r, Math.PI, 0, true); path.lineTo(r, cy - h / 2 + r); path.absarc(0, cy - h / 2 + r, r, 0, Math.PI, true); return path; };
    var shape = capsule(new T.Shape(), 0.3, 0.56, 0); shape.holes.push(capsule(new T.Path(), 0.17, 0.24, -0.11));
    geo.tab = new T.ExtrudeGeometry(shape, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 20 });
    geo.rivet = new T.CylinderGeometry(0.05, 0.062, 0.035, 24);
    var studio = studioEnv(), rough = brushed();
    var metal = function (color, r, map) { return new T.MeshStandardMaterial({ color: color, metalness: 1, roughness: r, roughnessMap: map || null, envMap: studio, envMapIntensity: 1.05, side: T.DoubleSide }); };
    mats.alu = metal(0xa3a19d, 0.32, rough);
    mats.rim = metal(0xc4c1bc, 0.2);
    mats.lid = metal(0x94918d, 0.36, rough);
    mats.shade = new T.MeshBasicMaterial({ color: 0x2a2522, toneMapped: false });
    mats.drops = dropletsNormal();

    F.forEach(function (f, i) { var c = makeCan(); setLabel(c, i); ring.push(c); scene.add(c); });
    solo = makeCan(true); arrange(solo, 1); setLabel(solo, 0); solo.visible = false; scene.add(solo);

  }

  /* photos des canettes (menu, caisse, panier) tirées de la même scène 3D, une par tâche.
     Faites pendant que l'introduction couvre encore l'écran : le canevas n'est redimensionné qu'une fois. */
  function makeThumbs() {
    var W = 360, H = 640, pr = renderer.getPixelRatio();
    var s2 = new T.Scene(); s2.environment = scene.environment;
    var cam = new T.PerspectiveCamera(22, W / H, 0.1, 40); cam.position.set(0, 1.9, 10.5); cam.lookAt(0, 0.05, 0);
    var l = new T.DirectionalLight(0xfff0dc, 0.9); l.position.set(-4, 5, 7); s2.add(l);
    var c = makeCan(); s2.add(c);
    renderer.setPixelRatio(1); renderer.setSize(W, H, false);
    return F.reduce(function (chain, f, i) {
      return chain.then(function () {
        setLabel(c, i); renderer.render(s2, cam); thumbs[i] = renderer.domElement.toDataURL('image/png');
      }).then(breathe);
    }, Promise.resolve()).then(function () {
      renderer.setPixelRatio(pr);
      window.KAIRA_THUMBS = thumbs;
      document.dispatchEvent(new Event('kaira:thumbs'));
    });
  }

  /* ---------- ingrédients flottants ---------- */
  var SLOTS = [[12, 30, 1.15], [78, 74, 1.3]];
  var sprites = [];
  F.forEach(function (f, i) {
    f.parts.forEach(function (part, n) {
      var src = (D.ing[f.id] || [])[part[0]]; if (!src) return;
      var sl = SLOTS[n], img = document.createElement('img'); img.src = src; img.alt = ''; img.decoding = 'async';
      var cap = document.createElement('span'); cap.className = 'cap'; cap.textContent = part[1];
      img.style.width = 'calc(var(--ing) * ' + sl[2] + ')';
      $('#ingFront').appendChild(img); $('#ingFront').appendChild(cap);
      var sp = { el: img, cap: cap, ar: 0.8, f: i, n: n, w: img.style.width, x: sl[0], y: sl[1], depth: sl[2], ph: n * 1.7 + i, rot: (n % 2 ? 1 : -1) * (8 + n * 4) };
      if (img.decode) img.decode().then(function () { sp.ar = img.naturalHeight / img.naturalWidth; }, function () {});
      sprites.push(sp);
    });
  });
  function hideSprite(s) { if (s.el.style.display !== 'none') { s.el.style.display = 'none'; s.cap.style.display = 'none'; } }
  var pv = null;
  function screenOf(x, y, z) { pv = pv || new T.Vector3(); pv.set(x, y, z).project(camera); return [(pv.x * 0.5 + 0.5) * W, (-pv.y * 0.5 + 0.5) * H]; }
  var burst = F.map(function () { return 0; });

  /* ---------- état ---------- */
  var cur = 0, angle = 0, target = 0, dragging = false, lastX = 0, moved = 0, auto = true, mx = 0, my = 0, started = false, shown = -1;
  var STEP = Math.PI * 2 / 6;
  function select(i, manual) {
    var delta = ((i - cur) % 6 + 9) % 6 - 3;
    target -= delta * STEP; cur = (i + 6) % 6; if (manual) auto = false;
  }
  document.addEventListener('keydown', function (e) {
    if (window.scrollY > 40 || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
    if (e.key === 'ArrowLeft') select(cur - 1, true);
    if (e.key === 'ArrowRight') select(cur + 1, true);
  });

  var hero = $('#hero');
  var ray = new (window.THREE.Raycaster)(), ptr = new (window.THREE.Vector2)(), hovered = -1, pop = [0, 0, 0, 0, 0, 0], spin = [0, 0, 0, 0, 0, 0];
  var px = -1e4, py = -1e4;
  function pick(e) {
    if (!camera || window.scrollY > 60) return -1;
    ptr.set(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1); ray.setFromCamera(ptr, camera);
    var hit = ray.intersectObjects(ring, true)[0]; if (!hit) return -1;
    var o = hit.object; while (o && ring.indexOf(o) < 0) o = o.parent;
    return o ? ring.indexOf(o) : -1;
  }
  hero.addEventListener('pointermove', function (e) {
    px = e.clientX; py = e.clientY;
    if (e.pointerType !== 'mouse' || dragging) return;
    hovered = pick(e); hero.style.cursor = hovered >= 0 ? 'pointer' : '';
  });
  hero.addEventListener('pointerleave', function () { hovered = -1; px = py = -1e4; });
  hero.addEventListener('click', function (e) {
    if (moved > 8 || e.target.closest('button,a')) return;
    var i = pick(e); if (i < 0) return;
    if (i === cur) { spin[i] += Math.PI * 2; burst[i] = 0.15; auto = false; } else select(i, true);
  });
  hero.addEventListener('pointerdown', function (e) { if (e.target.closest('button,a')) return; dragging = true; moved = 0; lastX = startX = e.clientX; startY = e.clientY; sideways = e.pointerType !== 'touch'; auto = false; hero.classList.add('drag'); });
  var startX = 0, startY = 0, sideways = true;
  window.addEventListener('pointermove', function (e) {
    mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5;
    if (!dragging) return;
    if (!sideways) {                                 // un défilement vertical ne doit pas changer de saveur
      var ax = Math.abs(e.clientX - startX), ay = Math.abs(e.clientY - startY);
      if (ax < 10 || ax < ay * 1.4) return;
      sideways = true; lastX = e.clientX;
    }
    var dx = e.clientX - lastX; lastX = e.clientX; target += dx * 0.006; moved += Math.abs(dx);
  });
  var release = function () {
    if (!dragging) return; dragging = false; hero.classList.remove('drag');
    var n = Math.round(-target / STEP); target = -n * STEP; cur = ((n % 6) + 6) % 6;
    if (compact) { clearTimeout(release.again); release.again = setTimeout(function () { auto = true; }, 3000); }
  };
  window.addEventListener('pointerup', release); window.addEventListener('pointercancel', release);
  setInterval(function () { if (auto && started && window.scrollY < 40 && !document.hidden && !reduce) select(cur + 1); }, 4200);

  function theme(i) {
    if (shown === i) return;
    var was = shown; shown = i;
    var layer = layers[i];
    world.appendChild(layer); layer.style.visibility = 'visible';       // la nouvelle couleur passe devant et se fond
    var tidy = function () { if (shown !== i) return; layers.forEach(function (l, n) { if (n !== i) l.style.visibility = ''; }); };
    if (was < 0 || reduce || !layer.animate) tidy();
    else layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: 'ease' }).onfinish = tidy;
    document.body.style.backgroundColor = F[i].pale;
    if (was >= 0) giants[was].classList.remove('on');
    var g = giants[i]; g.classList.add('on');
    if (!reduce && g.animate) g.animate([{ transform: 'translateY(.28em) scaleY(1.35)', opacity: 0 }, { transform: 'none', opacity: 0.95 }], { duration: 700, easing: 'cubic-bezier(.16,1,.3,1)' });
  }

  var W = 0, H = 0, S = 0, narrow = false, tall = false, short = false, compact = false;
  /* la place réellement libre : sous le titre du héros, ou au-dessus du texte d'une saveur */
  function heroBox() {
    if (short) return { x: W / 2, y: S * 0.55, h: S * 0.8 };
    var top = 138, bot = S - 24;
    return { x: W / 2, y: (top + bot) / 2, h: Math.min((bot - top) * 0.86, W * 0.66 * 1.87) };
  }
  function diveBox(i) {
    if (short) return { x: W * 0.73, y: S * 0.55, h: S * 0.76 };
    var top = 76, bot = S - (L.copy[i] || 0) - 40;
    var h = Math.max(130, Math.min((bot - top) * 0.9, W * 0.56 * 1.87));
    return { x: W / 2, y: top + Math.max(h, bot - top) / 2, h: h };
  }
  function toWorld(b) {
    var wpp = 7.985 / H, s = b.h * wpp / 3.75;
    return { x: (b.x - W / 2) * wpp, y: 0.1 + (H / 2 - b.y) * wpp - 0.1 * s, s: s };
  }
  /* les noms géants tiennent toujours dans la largeur : mesurés ici seulement */
  function fitGiants() {
    var max = W * (short ? 0.6 : 0.94), hb = compact ? heroBox() : null;
    giants.forEach(function (g) {
      g.style.fontSize = ''; g.style.top = ''; g.style.left = short ? '36%' : '';
      var w = g.offsetWidth;
      if (w > max) g.style.fontSize = (parseFloat(getComputedStyle(g).fontSize) * max / w) + 'px';
      if (hb) g.style.top = (short ? hb.y : Math.max(84 + g.offsetHeight * 0.5 + 4, hb.y - hb.h * 0.52 - g.offsetHeight * 0.45)) + 'px';
    });
  }
  function resize() {
    var el = renderer.domElement, w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight;
    var same = w === W && h === H;
    W = w; H = h;                                       // le canevas fait 100lvh : la barre du navigateur ne le change pas
    tall = innerWidth <= 820 && H > W * 0.9; short = H < 560 && W > H; compact = tall || short; narrow = tall;
    var ph = dive.firstElementChild.firstElementChild.offsetHeight || H;
    S = compact ? Math.min(ph, H) : H;
    measure(); fitGiants();
    if (same) return;                                   // rien à réallouer pendant qu'on défile
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
    scene.fog.near = compact ? 15.6 : 11; scene.fog.far = compact ? 23 : 22;
  }

  var fogC = null, t0 = performance.now();
  var L = { diveTop: 0, ph: 1, crate: 1e9, copy: [] };                 // mesures de page, relues seulement quand elle change
  var heroTexts = $$('.hero h1,.hint'), lastHf = -1, lastOut = -1;
  function measure() {
    L.diveTop = dive.offsetTop; L.ph = dive.firstElementChild.offsetHeight || H;
    L.crate = $('#caisse').offsetTop;
    copies = $$('.panel-copy', dive);
    L.copy = copies.map(function (c) { return c.offsetHeight; });
  }
  var copies = [], faded = [], smoothY = null, last = 0, slow = 0, seenFrames = 0;
  var ease = function (k, dt) { return 1 - Math.pow(1 - k, dt / 16.7); };       // même vitesse à 30 ou 120 images
  /* chaque texte est épinglé pendant que la canette se décompose, puis s'efface avant qu'elle change de saveur */
  function fadeCopies(y) {
    var pp = (y - L.diveTop) / L.ph;
    for (var i = 0; i < copies.length; i++) {
      var d = pp - i, o = d < 0.5 ? clamp((d + 0.12) / 0.16, 0, 1) : clamp(1 - (d - 0.36) / 0.1, 0, 1);
      if (d >= 0.04 && d < 0.36) o = 1;
      o = Math.round(o * 20) / 20;
      if (faded[i] === o) continue;
      faded[i] = o; copies[i].style.opacity = o === 1 ? '' : o; copies[i].style.visibility = o ? '' : 'hidden';
    }
  }
  /* appareil qui peine : on dessine la 3D un peu moins fin, plutôt que de saccader */
  function watch(dt) {
    if (dt > 26) slow++;
    if (++seenFrames < 45) return;
    var pr = renderer.getPixelRatio();
    if (slow > 22 && pr > 1.25) { renderer.setPixelRatio(Math.max(1.25, pr - 0.25)); renderer.setSize(W, H, false); }
    slow = 0; seenFrames = 0;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    var t = (now - t0) / 1000, raw = window.scrollY, dt = Math.min(80, last ? now - last : 16.7); last = now;
    var diveTop = L.diveTop, ph = L.ph;
    /* la caisse couvre tout l'écran : plus rien à dessiner derrière */
    var after = raw > L.crate + 48;
    document.body.classList.toggle('after', after);
    document.body.classList.toggle('under', raw > L.crate - 70);     // fond clair sous le logo : voile sombre en haut
    if (after || document.body.classList.contains('menu-open')) {
      if (after) { document.body.classList.remove('diving'); sprites.forEach(hideSprite); smoothY = raw; }
      return;
    }
    watch(dt);
    fadeCopies(raw);
    /* la molette avance par à-coups : la canette, elle, suit en douceur */
    if (smoothY === null || reduce || Math.abs(raw - smoothY) > H * 1.6) smoothY = raw; else smoothY += (raw - smoothY) * ease(0.22, dt);
    if (Math.abs(raw - smoothY) < 0.5) smoothY = raw;
    var y = smoothY;
    var k = smooth(clamp(y / diveTop, 0, 1));                       // ronde -> canette seule
    var pr = clamp((y - diveTop) / ph, 0, 6);                       // position dans la plongée, en saveurs
    var base = Math.min(5, Math.floor(pr)), fr = pr - base;
    var pe = base < 5 ? base + smooth(clamp((fr - 0.5) / 0.34, 0, 1)) : 5;            // elle tourne vers la saveur suivante
    var dec = smooth(clamp((fr - 0.04) / 0.18, 0, 1)) * (1 - smooth(clamp((fr - 0.32) / 0.1, 0, 1)));   // 0 : entière, 1 : décomposée
    var out = clamp((y - (L.crate - H * 0.7)) / (H * 0.7), 0, 1);       // la caisse monte et recouvre la 3D
    var idx = k < 0.5 ? cur : Math.round(pe);
    theme(idx);
    var hf = clamp(1 - k * 2.6, 0, 1);
    if (hf !== lastHf) { lastHf = hf; heroTexts.forEach(function (el) { el.style.opacity = hf; el.style.visibility = hf ? '' : 'hidden'; }); }

    angle += (target - angle) * (reduce ? 1 : ease(0.085, dt));
    var R = narrow ? 3.4 : 4.4, baseScale = narrow ? 0.82 : 1;
    var lift = narrow ? -0.62 : 0.02;

    var hb = compact ? toWorld(heroBox()) : null;
    ring.forEach(function (c, i) {
      if (compact) {
        var ang = Math.atan2(Math.sin(i * STEP + angle), Math.cos(i * STEP + angle)), d = ang / STEP, ad = Math.min(Math.abs(d), 1);
        var side = 7.985 * W / H * 1.7;                        // les voisines restent hors de l'écran
        pop[i] += ((hovered === i && k < 0.05 ? 1 : 0) - pop[i]) * 0.14;
        var tn = spin[i] * 0.09; spin[i] -= tn; c.userData.turned = (c.userData.turned || 0) + tn;
        c.position.set(hb.x + d * side * (1 + k * 1.6), hb.y + Math.sin(t * 1.3 + i) * 0.05 + pop[i] * 0.2 + k * (i % 2 ? 4 : -4), -k * 3);
        c.rotation.set(0.24, Math.sin(t * 0.55 + i) * 0.3 - d * 5 + c.userData.turned, -clamp(d, -1, 1) * 0.08);
        c.scale.setScalar(hb.s * (1 - k * 0.35) * (1 + pop[i] * 0.07));
        c.visible = Math.abs(d) < 0.75 && !(k > 0.02 && i === cur) && k < 0.98;
        return;
      }
      var a = i * STEP + angle, front = (Math.cos(a) + 1) / 2;
      var spread = 1 + k * 1.7;
      c.position.set(Math.sin(a) * R * spread, lift + Math.sin(t * 1.3 + i) * 0.07 + (1 - front) * 0.35 + k * k * (i % 2 ? 11 : -11), Math.cos(a) * R - k * 3);
      pop[i] += ((hovered === i && k < 0.05 ? 1 : 0) - pop[i]) * 0.14;
      var turn = spin[i] * 0.09; spin[i] -= turn; c.userData.turned = (c.userData.turned || 0) + turn;
      c.position.y += pop[i] * 0.28;
      c.rotation.set(0.27, Math.sin(t * 0.55 + i) * 0.22 * front + mx * 0.5 * front + Math.sin(a) * -0.35 + pop[i] * 0.45 + c.userData.turned, -Math.sin(a) * 0.12 - pop[i] * 0.08);
      c.scale.setScalar(baseScale * (0.84 + 0.16 * Math.pow(front, 6)) * (1 - k * 0.35) * (1 + pop[i] * 0.09));
      c.visible = !(k > 0.02 && i === cur) && k < 0.98;
    });

    solo.visible = k > 0.02 && out < 0.99;
    if (solo.visible) {
      setLabel(solo, k < 0.5 ? cur : Math.round(pe));
      var sx = narrow ? 0 : 2.45, sy = narrow ? 1.05 : -0.05, sc = narrow ? 0.66 : 1.06;
      solo.position.set(sx * k + Math.sin(pe * Math.PI) * 0.15, lift * (1 - k) + sy * k + Math.sin(t * 1.2) * 0.08, R - k * (narrow ? 1.5 : 0.2));
      solo.rotation.set(0.27 - 0.03 * k + my * 0.2, (k + pe) * Math.PI * 2 + Math.sin(t * 0.7) * 0.12 + mx * 0.3 - (narrow ? 0 : 0.2 * k), (-0.16 + Math.sin(pe * Math.PI * 2) * 0.12) * k);
      solo.scale.setScalar(baseScale + (sc - baseScale) * k);
      if (compact) {
        var db = toWorld(diveBox(Math.round(pe)));
        solo.position.set(hb.x + (db.x - hb.x) * k, hb.y + (db.y - hb.y) * k + Math.sin(t * 1.2) * 0.05, 0);
        solo.rotation.set(0.24, (k + pe) * Math.PI * 2 + Math.sin(t * 0.7) * 0.1, (-0.1 + Math.sin(pe * Math.PI * 2) * 0.08) * k);
        solo.scale.setScalar(hb.s + (db.s - hb.s) * k);
      }
      /* la coupe : les morceaux s'écartent et laissent voir l'ingrédient à l'intérieur */
      var u = solo.userData; arrange(solo, F[idx].cuts);
      var gp = (u.cut === 1 ? 0.95 : 1.35) * dec, G = u.groups;
      G[0].position.y = gp; G[0].rotation.y = 0.8 * dec; G[0].rotation.z = 0.05 * dec;
      G[1].rotation.y = -0.5 * dec;
      G[2].position.y = -gp; G[2].rotation.y = -0.7 * dec; G[2].rotation.z = -0.05 * dec;
      solo.scale.multiplyScalar(1 / (1 + 0.36 * dec));
    }


    fogC = fogC || scene.fog.color.clone();
    fogC.set(F[idx].pale); scene.fog.color.lerp(fogC, 0.06);
    camera.position.x = compact ? 0 : mx * 0.5; camera.position.y = compact ? 0.25 : 0.25 - my * 0.35; camera.lookAt(0, 0.1, 0);

    /* ingrédients : autour de la canette au départ, puis légendés de part et d'autre quand elle se décompose */
    var tgt = k < 0.5 ? 1 - k * 2 : dec;
    for (var q = 0; q < 6; q++) burst[q] += (((q === idx && started) ? Math.max(0, tgt) * (1 - out) : 0) - burst[q]) * ease(0.1, dt);
    var cy = narrow ? 36 : 50, open = k > 0.5, sc0 = solo.scale.x, Rpx = 0;
    var sbox = compact ? (open ? diveBox(idx) : heroBox()) : null;
    if (open && dec > 0.01) { camera.updateMatrixWorld(); Rpx = H / (2 * (camera.position.z - solo.position.z) * 0.2679) * sc0; }
    sprites.forEach(function (s) {
      var e = burst[s.f];
      if (e < 0.012 || (open && dec < 0.01)) { hideSprite(s); return; }
      s.el.style.display = '';
      var bob = reduce ? 0 : Math.sin(t * 0.9 + s.ph) * 1.2, X, Y, wpx;
      if (open) {
        var nc = F[idx].cuts;
        if (s.n >= nc) { hideSprite(s); return; }
        var sd = s.n ? -1 : 1, gy = nc === 1 ? 0 : sd * (0.5 + 0.675 * dec), a = screenOf(solo.position.x, solo.position.y + gy * sc0, solo.position.z);
        wpx = Math.round(clamp(Rpx * (nc === 1 ? 1.5 : 1.2), 56, 300));
        X = a[0]; Y = a[1] + (reduce ? 0 : Math.sin(t * 0.9 + s.ph) * 3);
        var wp = wpx + 'px'; if (s.el.style.width !== wp) s.el.style.width = wp;
        s.cap.style.display = 'flex'; s.cap.classList.toggle('l', sd < 0); s.cap.style.opacity = clamp((e - 0.45) / 0.4, 0, 1);
        var cw = s.cap.offsetWidth || s.cap.textContent.length * 8 + 34, cx = a[0] + sd * Rpx * 1.12;
        cx = sd > 0 ? Math.min(cx, W - cw - 8) : Math.max(cx, cw + 8);
        s.cap.style.transform = 'translate3d(' + cx + 'px,' + a[1] + 'px,0) translate(' + (sd > 0 ? '0' : '-100%') + ',-50%)';
      } else {
        s.cap.style.display = 'none';
        var x = 50 + (s.x - 50) * e, yy = cy + (s.y - cy) * e;
        if (compact) {
          var bx = sbox, off = [[-1, -0.3], [1, -0.4]][s.n], reach = tall ? Math.min(W * 0.41, bx.h * 0.5) : bx.h * 0.5;
          x = (bx.x + off[0] * reach * e) / W * 100; yy = (bx.y + off[1] * bx.h * e) / H * 100;
          s.el.style.width = Math.round(bx.h * (s.n % 2 ? 0.2 : 0.24)) + 'px';
        } else if (s.el.style.width !== s.w) s.el.style.width = s.w;
        X = x * W / 100 + mx * -38 * s.depth; Y = (yy + bob) * H / 100 + my * -26 * s.depth;
      }
      s.el.style.opacity = Math.min(1, e * 1.4);
      s.el.style.transform = 'translate3d(' + X + 'px,' + Y + 'px,0) translate(-50%,-50%) scale(' + (0.3 + 0.7 * e) + ') rotate(' + (s.rot * e + Math.sin(t * 0.5 + s.ph) * 7) + 'deg)';
    });

    if (out !== lastOut) { lastOut = out; renderer.domElement.style.opacity = 1 - out; }
    document.body.classList.toggle('diving', k > 0.5);
    if (out < 0.99) renderer.render(scene, camera);
  }

  /* ---------- introduction ---------- */
  var intro = $('#intro'), ready = false, t1 = performance.now(), gone = false;
  function enter() {
    if (gone || !ready) return; gone = true; started = true;
    intro.classList.add('leave'); document.body.classList.remove('locked');
    setTimeout(function () { intro.remove(); }, reduce ? 0 : 1100);
  }
  function markReady() {
    ready = true;
    setTimeout(enter, Math.max(250, 2900 - (performance.now() - t1)));
  }

  function fail() { document.body.classList.add('no3d'); ready = true; setTimeout(enter, 1500); theme(0); }

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  /* les images se décodent tout de suite, hors du fil principal */
  var imgs = {}, decoded = Promise.all(F.reduce(function (l, f) { return l.concat(f.id, 'name-' + f.id); }, []).map(function (key) {
    var im = new Image(); im.src = ART[key]; imgs[key] = im;
    return im.decode();
  }));
  /* rend la main au navigateur entre deux étapes lourdes */
  function breathe() { return new Promise(function (ok) { setTimeout(ok, 0); }); }

  function boot3d() {
    var chain = decoded.then(function () { init3d(); }).then(breathe);
    F.forEach(function (f, k) { chain = chain.then(function () { labelTex[k] = drawLabel(imgs[f.id], imgs['name-' + f.id]); }).then(breathe); });
    chain.then(function () {
      ring.concat([solo]).forEach(function (c) { var n = c.userData.i; c.userData.i = -1; setLabel(c, n); });
    }).then(makeThumbs).then(function () {
      resize(); window.addEventListener('resize', resize);
      requestAnimationFrame(frame); markReady();
    }).catch(function (err) { console.warn('3D indisponible', err); fail(); });
  }
  setTimeout(boot3d, reduce ? 0 : 2150);
})();
