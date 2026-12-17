"""Reconstruit le site à partir de ce dossier « sources ».

    python sources/construire.py

Écrit index.html, js/donnees/*.js, les ingrédients détourés et les images du paysage."""
import base64, io, json, os, re, runpy
import numpy as np, cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
FLAVOURS = ["bissap", "gingembre", "bouye", "tamarin", "ananas-menthe", "citron-gingembre"]
for d in (("assets", "ingredients"), ("assets", "paysage", "animation"), ("js", "donnees")):
    os.makedirs(os.path.join(ROOT, *d), exist_ok=True)

# WebP partout : à qualité égale, deux à dix fois plus léger que JPEG et PNG
def webp_data(im, q=84):
    b = io.BytesIO(); im.save(b, "WEBP", quality=q, method=6)
    return "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()

def fichier_data(*chemin):
    """Masques et découpes : ce sont des valeurs, pas des photos, donc sans aucune perte."""
    b = io.BytesIO(); Image.open(os.path.join(*chemin)).save(b, "WEBP", lossless=True, quality=100, method=6, exact=True)
    return "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()

# ---------- habillages et paysage ----------
art = {}
for f in FLAVOURS:
    im = Image.open(os.path.join(HERE, "images", f"label-{f}.png")).convert("RGB")
    w, h = im.size
    target = 2048 / 978
    if w / h > target:
        nw = int(h * target); im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = int(w / target); im = im.crop((0, h - nh, w, h))
    art[f] = webp_data(im.resize((2048, 978), Image.LANCZOS), 86)
for f in FLAVOURS:
    a = np.asarray(Image.open(os.path.join(HERE, "images", f"name-{f}.png")).convert("RGB")).astype(np.float32)
    spill = a[..., 2] - np.maximum(a[..., 0], a[..., 1])
    alpha = np.clip((150 - spill) / 110, 0, 1); alpha[spill < 40] = 1
    a[..., 2] = np.where(alpha < 0.999, np.minimum(a[..., 2], np.maximum(a[..., 0], a[..., 1]) + 12), a[..., 2])
    im = Image.fromarray(np.dstack([a, alpha * 255]).astype(np.uint8), "RGBA")
    im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox())
    im.thumbnail((670, 450), Image.LANCZOS)      # la taille exacte à laquelle il est dessiné sur l'étiquette
    art["name-" + f] = webp_data(im, 92)
    print("lettrage", f, im.size)

# le paysage : les JPEG de travail restent dans sources/, le site reçoit des WebP
TRAVAIL = os.path.join(HERE, "travail"); os.makedirs(TRAVAIL, exist_ok=True)
for n in ("paysage", "paysage-portrait"):
    im = Image.open(os.path.join(HERE, "images", n + ".png")).convert("RGB")
    im.save(os.path.join(TRAVAIL, n + ".jpg"), quality=84)
    im.save(os.path.join(ROOT, "assets", "paysage", n + ".webp"), quality=82, method=6)
open(os.path.join(ROOT, "js", "donnees", "textures.js"), "w").write("window.KAIRA_ART=" + json.dumps(art) + ";")

# un fichier par orientation, chargé seulement quand le visiteur approche du paysage
runpy.run_path(os.path.join(HERE, "masques.py"))
ANIM = os.path.join(ROOT, "assets", "paysage", "animation")
for n in ("paysage", "paysage-portrait"):
    pay = {
        n: webp_data(Image.open(os.path.join(TRAVAIL, n + ".jpg")), 82),
        "mask-" + n: fichier_data(ANIM, "mask-" + n + ".png"),
        "fleurs-" + n: fichier_data(ANIM, "fleurs-" + n + ".png"),
        "fond-" + n: webp_data(Image.open(os.path.join(ANIM, "fond-" + n + ".jpg")), 86),
        "pivots-" + n: json.load(open(os.path.join(ANIM, "fleurs-" + n + ".json"))),
    }
    open(os.path.join(ROOT, "js", "donnees", n + ".js"), "w").write("Object.assign(window.KAIRA_ART," + json.dumps(pay) + ");")

# ---------- ingrédients : détourage du fond bleu ----------
ing = {}
for f in FLAVOURS:
    a = np.asarray(Image.open(os.path.join(HERE, "images", f"ing-{f}.png")).convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    spill = b - np.maximum(r, g)                      # à quel point le pixel est « bleu pur »
    alpha = np.clip((150 - spill) / 110, 0, 1)
    alpha[spill < 40] = 1
    rgb = a.copy()
    rgb[..., 2] = np.minimum(b, np.maximum(r, g) + 12)  # retire le reflet bleu
    mask = (alpha > 0.5).astype(np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(mask, 8)
    ids = sorted((i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > 3500), key=lambda i: -st[i, cv2.CC_STAT_AREA])[:4]
    if f == "ananas-menthe":                          # on ajoute la plus grande feuille de menthe (la plus verte), en dernier
        rest = sorted((i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > 3500 and i not in ids), key=lambda i: -st[i, cv2.CC_STAT_AREA])
        green = [i for i in rest if rgb[..., 1][lab == i].mean() > rgb[..., 0][lab == i].mean() * 1.15]
        if green: ids.append(green[0])
    files = []
    for k, i in enumerate(ids):
        x, y, w, h = st[i, :4]
        x0, y0, x1, y1 = max(0, x - 4), max(0, y - 4), min(a.shape[1], x + w + 4), min(a.shape[0], y + h + 4)
        keep = cv2.dilate((lab[y0:y1, x0:x1] == i).astype(np.uint8), np.ones((5, 5), np.uint8))
        al = alpha[y0:y1, x0:x1] * keep
        out = np.dstack([rgb[y0:y1, x0:x1], al * 255]).astype(np.uint8)
        piece = Image.fromarray(out, "RGBA"); piece.thumbnail((420, 420), Image.LANCZOS)
        name = f"{f}-{k}.webp"; piece.save(os.path.join(ROOT, "assets", "ingredients", name), quality=88)
        files.append("assets/ingredients/" + name)
    ing[f] = files
    print(f, len(files), "morceaux")

# ---------- index.html : logo en ligne ----------
svg = open(os.path.join(ROOT, "assets", "logo.svg"), encoding="utf8").read()
paths = re.findall(r'<path id="(\w+)" fill="[^"]+" fill-rule="evenodd" d="([^"]+)"/>', svg)
suns = re.findall(r'<g id="(sun\d)"[^>]*>(.*?)</g>', svg, flags=re.S)
def logo(prefix):
    out = []
    for nm, d in paths:
        out.append(f'<path id="{prefix}{nm}" class="ltr" d="{d}"/>' if prefix else f'<path class="ltr" d="{d}"/>')
    for nm, inner in suns:
        inner = inner.replace('stroke="none"', "")
        out.append(f'<g{f" id={chr(34)}{prefix}{nm}{chr(34)}" if prefix else ""} class="sun">{inner}</g>')
    return "".join(out)
data = {
    "paths": [d for _, d in paths],
    "circles": [list(map(float, m)) for m in re.findall(r'<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"', svg)],
    "rays": [list(map(float, m)) for m in re.findall(r'<line class="ray" x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)" stroke-width="([\d.]+)"', svg)],
    "ing": ing,
}
tpl = open(os.path.join(HERE, "gabarit.html"), encoding="utf8").read()
tpl = tpl.replace("{{LOGO_SYMBOL}}", logo("")).replace("{{LOGO_INTRO}}", logo("i-"))
open(os.path.join(ROOT, "js", "donnees", "donnees.js"), "w", encoding="utf8").write("window.KAIRA_DATA=" + json.dumps(data) + ";")
open(os.path.join(ROOT, "index.html"), "w", encoding="utf8").write(tpl)
print("ok", len(tpl))
