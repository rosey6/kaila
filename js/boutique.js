/* Kaïra : caisse à composer, panier et commande (envoyée par le client sur WhatsApp). */
(function () {
  'use strict';
  /* ===== Prix en francs CFA ===== */
  var UNIT = 600;                       // la canette seule
  var PACK = { 6: 3500, 12: 6600 };     // une seule saveur
  var BOX = { 6: 3600, 12: 6900 };      // caisse composée
  var FREE_SHIP = 10000, SHIP_COST = 1000, PROMO = { KAIRA10: 0.1 }, MAX = 20;
  var WHATSAPP = '2250700000000';

  var F = window.KAIRA_FLAVOURS;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var money = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  var fmt = function (n) { return money.format(Math.round(n)) + '\u00a0FCFA'; };
  var byId = function (id) { return F.map(function (f) { return f.id; }).indexOf(id); };
  var thumbs = function () { return window.KAIRA_THUMBS || []; };

  $$('[data-p1]').forEach(function (n) { n.textContent = fmt(UNIT); });

  var toastT;
  function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2400); }

  /* ===== Panier ===== */
  var KEY = 'kaira-cart-xof-v1', cart = [], promo = '';
  function info(l) {
    var size = l.size;
    if (l.mix) {
      var c = {}; l.mix.forEach(function (i) { c[i] = (c[i] || 0) + 1; });
      return { name: 'Caisse composée', sub: Object.keys(c).map(function (i) { return c[i] + ' ' + F[i].name; }).join(', '), price: BOX[size], img: l.mix[0] };
    }
    var i = byId(l.id);
    return { name: F[i].name, sub: size === 1 ? 'Canette de 33 cl' : size + ' canettes de 33 cl', price: size === 1 ? UNIT : PACK[size], img: i };
  }
  function valid(l) {
    if (!l || [1, 6, 12].indexOf(l.size) < 0 || (l.mix && l.size === 1) || !Number.isInteger(l.qty) || l.qty < 1) return false;
    if (l.mix) return Array.isArray(l.mix) && l.mix.length === l.size && l.mix.every(function (i) { return Number.isInteger(i) && F[i]; });
    return byId(l.id) >= 0;
  }
  try { var raw = JSON.parse(localStorage.getItem(KEY) || '{}'); cart = (raw.cart || []).filter(valid); promo = PROMO[raw.promo] ? raw.promo : ''; } catch (e) { cart = []; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ cart: cart, promo: promo })); } catch (e) { /* indisponible */ } }
  function keyOf(l) { return l.size + ':' + (l.mix ? l.mix.slice().sort().join('') : l.id); }
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* la canette part du bouton et tombe dans le sac : on voit où va l'article */
  function bump() {
    var btn = $('#cartBtn'), badge = $('#cartCount');
    if (reduce || !btn.animate) return;
    btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16) rotate(-8deg)' }, { transform: 'scale(.96) rotate(3deg)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    badge.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.2)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  }
  function fly(from, src) {
    if (reduce || !from || !from.animate || !src) { bump(); return; }
    var a = from.getBoundingClientRect(), b = $('#cartBtn').getBoundingClientRect();
    var img = document.createElement('img'); img.src = src; img.alt = ''; img.className = 'fly';
    var x = a.left + a.width / 2, y = a.top + a.height / 2, dx = b.left + b.width / 2 - x, dy = b.top + b.height / 2 - y;
    img.style.left = x + 'px'; img.style.top = y + 'px';
    document.body.appendChild(img);
    var anim = img.animate([
      { transform: 'translate(-50%,-50%) scale(.9) rotate(0deg)', opacity: 0 },
      { transform: 'translate(-50%,-50%) translate(' + dx * 0.12 + 'px,' + -70 + 'px) scale(1.05) rotate(-8deg)', opacity: 1, offset: 0.24 },
      { transform: 'translate(-50%,-50%) translate(' + dx + 'px,' + dy + 'px) scale(.25) rotate(20deg)', opacity: 0.5 }
    ], { duration: 780, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' });
    anim.onfinish = function () { img.remove(); bump(); };
    anim.oncancel = function () { img.remove(); };
  }
  /* le bouton confirme sur place */
  function confirmBtn(btn) {
    if (!btn) return;
    var ok = $('.ok', btn);
    if (!ok) {
      ok = document.createElement('span'); ok.className = 'ok'; ok.setAttribute('aria-hidden', 'true');
      ok.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Ajouté';
      btn.appendChild(ok); void btn.offsetWidth;
    }
    btn.classList.add('done'); clearTimeout(btn._t); btn._t = setTimeout(function () { btn.classList.remove('done'); }, 1100);
  }

  function add(line, from, pointer) {
    var same = cart.filter(function (l) { return keyOf(l) === keyOf(line); })[0];
    if (same) same.qty = Math.min(MAX, same.qty + 1); else cart.push(line);
    save(); render(); toast(info(line).name + (line.mix ? ' ajoutée' : ' ajouté') + ' au panier');
    confirmBtn(from);
    if (pointer) fly(from, thumbs()[info(line).img]); else bump();
  }
  function totals() {
    var sub = 0, n = 0; cart.forEach(function (l) { sub += info(l).price * l.qty; n += l.qty; });
    var disc = promo ? Math.round(sub * PROMO[promo]) : 0, after = sub - disc;
    var ship = !cart.length || after >= FREE_SHIP ? 0 : SHIP_COST;
    return { sub: sub, n: n, disc: disc, after: after, ship: ship, total: after + ship };
  }
  function render() {
    var t = totals(), cnt = $('#cartCount'); cnt.hidden = !t.n; cnt.textContent = t.n;
    $('#cartBtn').setAttribute('aria-label', t.n ? 'Ouvrir le panier, ' + t.n + ' article' + (t.n > 1 ? 's' : '') : 'Ouvrir le panier, vide');
    var ul = $('#lines'); ul.innerHTML = '';
    cart.forEach(function (l, k) {
      var p = info(l), li = document.createElement('li');
      li.innerHTML = '<img alt=""><div><h3></h3><p class="sub"></p><div class="qty"><button type="button" data-m>−</button><output></output><button type="button" data-p>+</button></div></div><div class="line-end"><b></b><button type="button" class="rm">Retirer</button></div>';
      $('img', li).src = thumbs()[p.img] || ''; $('h3', li).textContent = p.name; $('.sub', li).textContent = p.sub;
      $('output', li).textContent = l.qty; $('b', li).textContent = fmt(p.price * l.qty);
      $('[data-m]', li).setAttribute('aria-label', 'Moins de ' + p.name); $('[data-p]', li).setAttribute('aria-label', 'Plus de ' + p.name);
      $('[data-m]', li).onclick = function () { if (--l.qty < 1) cart.splice(k, 1); save(); render(); };
      $('[data-p]', li).onclick = function () { l.qty = Math.min(MAX, l.qty + 1); save(); render(); };
      $('.rm', li).onclick = function () { cart.splice(k, 1); save(); render(); };
      ul.appendChild(li);
    });
    var has = !!cart.length;
    $('#empty').hidden = has; ul.hidden = !has; $('#cartFoot').hidden = !has; $('#shipText').hidden = !has; $('.track').hidden = !has;
    $('#shipText').textContent = t.after < FREE_SHIP ? 'Plus que ' + fmt(FREE_SHIP - t.after) + ' pour la livraison offerte' : 'Livraison offerte';
    $('#shipFill').style.transform = 'scaleX(' + Math.min(1, t.after / FREE_SHIP) + ')';
    $('#tSub').textContent = fmt(t.sub); $('#tDiscRow').hidden = !t.disc; $('#tDisc').textContent = '− ' + fmt(t.disc);
    $('#tShip').textContent = t.ship ? fmt(t.ship) : 'Offerte'; roll($('#tTotal'), t.total); $('#chkTotal').textContent = fmt(t.total);
    $('#promoMsg').textContent = promo ? 'Code ' + promo + ' appliqué' : '';
  }

  function roll(el, to) {
    var from = el._v === undefined ? to : el._v; el._v = to;
    if (reduce || from === to || !$('#cart').open) { el.textContent = fmt(to); return; }
    var t0 = performance.now();
    (function step(now) {
      var k = Math.min(1, (now - t0) / 320), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(from + (el._v - from) * e);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
    setTimeout(function () { el.textContent = fmt(el._v); }, 400);
  }

  /* ===== Caisse à composer ===== */
  var size = 6, crate = [];
  function renderShelf() {
    var s = $('#shelf'); s.innerHTML = '';
    F.forEach(function (f, i) {
      var b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--sc', f.c); b.dataset.put = i;
      b.innerHTML = '<img alt="" src="' + (thumbs()[i] || '') + '"><span>' + f.name + '</span>';
      b.setAttribute('aria-label', 'Mettre une canette de ' + f.name + ' dans la caisse');
      s.appendChild(b);
    });
  }
  function renderCrate(dropped) {
    var ol = $('#crate'); ol.innerHTML = ''; ol.dataset.size = size;
    for (var k = 0; k < size; k++) {
      var li = document.createElement('li');
      if (crate[k] !== undefined) {
        var b = document.createElement('button'); b.type = 'button'; b.dataset.take = k;
        b.setAttribute('aria-label', 'Retirer ' + F[crate[k]].name);
        b.innerHTML = '<img alt="" src="' + (thumbs()[crate[k]] || '') + '">';
        if (dropped && dropped.indexOf(k) >= 0) { b.className = 'drop'; b.style.animationDelay = (dropped.indexOf(k) * 70) + 'ms'; }
        li.appendChild(b);
      }
      ol.appendChild(li);
    }
    var left = size - crate.length;
    $('#crateInfo').textContent = left ? 'Encore ' + left + ' canette' + (left > 1 ? 's' : '') + ' à choisir' : 'Votre caisse est prête';
    var btn = $('#addCrate'), was = btn.disabled; btn.disabled = !!left; $('#cratePrice').textContent = fmt(BOX[size]);
    if (was && !left && dropped && !reduce && btn.animate) btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }], { duration: 300, delay: 320, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  }
  function fill(fn) { var d = []; while (crate.length < size) { d.push(crate.length); crate.push(fn(crate.length)); } renderCrate(d); }
  $('#oneEach').addEventListener('click', function () { crate = []; fill(function (k) { return k % 6; }); });
  $('#surprise').addEventListener('click', function () { crate = []; fill(function () { return Math.floor(Math.random() * 6); }); });
  $('#emptyCrate').addEventListener('click', function () { crate = []; renderCrate(); });
  $('#addCrate').addEventListener('click', function (e) { if (crate.length !== size) return; add({ mix: crate.slice(), size: size, qty: 1 }, e.currentTarget, e.detail > 0); crate = []; renderCrate(); });
  $$('.size button').forEach(function (b) {
    b.addEventListener('click', function () {
      size = +b.dataset.size; crate = crate.slice(0, size);
      $$('.size button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); renderCrate();
    });
  });

  function shut(d) {
    if (d.id !== 'cart' || reduce) { d.close(); return; }
    d.classList.add('closing'); setTimeout(function () { d.classList.remove('closing'); d.close(); }, 220);
  }

  /* ===== Clics et dialogues ===== */
  var cartDlg = $('#cart'), chk = $('#checkout');
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-pack]');
    if (t) {
      var v = t.dataset.pack === 'hero' ? (t.dataset.flavour || 'bissap') + ':1' : t.dataset.pack;
      add({ id: v.split(':')[0], size: +v.split(':')[1], qty: 1 }, t, e.detail > 0); return;
    }
    t = e.target.closest('[data-put]');
    if (t) { if (crate.length < size) { crate.push(+t.dataset.put); renderCrate([crate.length - 1]); } else toast('La caisse est pleine'); return; }
    t = e.target.closest('[data-take]');
    if (t) {
      if (t.classList.contains('leave')) return;
      var k = +t.dataset.take, done = function () { crate.splice(k, 1); renderCrate(); };
      if (reduce || !e.detail) { done(); return; }
      t.classList.add('leave'); setTimeout(done, 160); return;
    }
    t = e.target.closest('[data-close]'); if (t) { shut(t.closest('dialog')); return; }
    if (e.target instanceof HTMLDialogElement && e.target.open) {
      var r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) shut(e.target);
    }
  });
  $('#cartBtn').addEventListener('click', function (e) {
    render(); cartDlg.showModal();
  });
  $('#promoForm').addEventListener('submit', function (e) {
    e.preventDefault(); var v = $('#promo').value.trim().toUpperCase(); if (!v) return;
    promo = PROMO[v] ? v : ''; save(); render(); if (!promo) $('#promoMsg').textContent = 'Code inconnu'; else $('#promo').value = '';
  });
  $('#checkoutBtn').addEventListener('click', function () { $('#chkForm').hidden = false; $('#chkDone').hidden = true; $('#formErr').textContent = ''; cartDlg.close(); chk.showModal(); });
  $('#orderForm').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target, bad = false;
    $$('input[required],select[required]', f).forEach(function (el) {
      var ok = el.value.trim() && (el.type !== 'email' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim()));
      el.classList.toggle('bad', !ok); if (!ok) bad = true;
    });
    if (bad) { $('#formErr').textContent = 'Merci de compléter les champs entourés de rouge.'; return; }
    var v = function (n) { return f.elements[n].value.trim(); }, t = totals(), no = 'KA-' + Math.random().toString(36).slice(2, 8).toUpperCase();
    var pay = f.elements.pay.value === 'mobile' ? 'mobile money' : 'paiement à la livraison';
    var ul = $('#doneLines'); ul.innerHTML = '';
    var rows = cart.map(function (l) { var p = info(l); return [l.qty + ' × ' + p.name + ' (' + p.sub + ')', fmt(p.price * l.qty)]; });
    rows.push(['Livraison', t.ship ? fmt(t.ship) : 'Offerte'], ['Total', fmt(t.total)]);
    rows.forEach(function (r) { var li = document.createElement('li'), a1 = document.createElement('span'), b1 = document.createElement('b'); a1.textContent = r[0]; b1.textContent = r[1]; li.appendChild(a1); li.appendChild(b1); ul.appendChild(li); });
    var msg = 'Bonjour Kaïra, voici ma commande ' + no + ' :\n' + rows.map(function (r) { return '- ' + r[0] + ' : ' + r[1]; }).join('\n') +
      '\n\nNom : ' + v('fn') + ' ' + v('ln') + '\nAdresse : ' + v('ad') + ', ' + v('ci') + ', ' + v('co') + '\nE-mail : ' + v('em') + '\nPaiement : ' + pay;
    $('#waSend').href = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(msg);
    $('#doneName').textContent = v('fn'); $('#doneNo').textContent = no;
    $('#chkForm').hidden = true; $('#chkDone').hidden = false;
  });

  $('#waSend').addEventListener('click', function () { cart = []; promo = ''; save(); render(); $('#orderForm').reset(); });

  function boot() { renderShelf(); renderCrate(); render(); }
  document.addEventListener('kaira:thumbs', boot);
  boot();
})();
