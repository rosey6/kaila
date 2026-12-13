"""Animation du paysage : seuls bougent les feuillages des arbres, l'eau et les hibiscus.

mask-*  : rouge = eau, vert = feuillages des arbres, bleu = angle du courant.
fleurs-* : découpe des hibiscus ; fond-* : la même image, fleurs effacées (elle reste immobile derrière)."""
import json, os
import numpy as np, cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
IMG = os.path.join(ROOT, "assets", "paysage")          # les deux dessins
ANIM = os.path.join(IMG, "animation")                  # masques et découpes

# tous les points sont en pourcentage de l'image
SCENES = {
    "paysage": {
        "river": [(62.5, 62), (65.5, 54), (69, 49), (72, 54), (76, 61), (82, 64), (94, 62)],   # (y, x) du milieu du courant
        "water": [(59, 61.5), (63, 61.5), (57, 65), (60, 68), (68, 70.5), (82, 71.5), (99, 74), (99, 89), (86, 91), (75, 93), (60, 93), (45, 91), (37, 87), (37, 82), (52, 79), (50, 75), (36, 69.5), (37, 68), (48, 66), (55, 65)],
        "canopies": [(83, 13, 22, 15), (15, 43, 12, 7), (30, 51, 5, 3), (77.5, 56.5, 4.2, 4.2)],
        "flowers": [(170, 728, 172, 158, 292, 622), (462, 872, 130, 100, 530, 806), (630, 818, 84, 74, 690, 752),
                    (1433, 890, 98, 84, 1375, 812), (1568, 798, 56, 44, 1537, 762), (376, 662, 26, 40, 376, 630)],
        "plumes": [[(805, 905), (850, 820), (935, 778), (945, 815), (880, 860), (850, 915)], [(1525, 645), (1600, 645), (1672, 730), (1672, 790), (1620, 750)]],
    },
    "paysage-portrait": {
        "river": [(62.5, 54), (65, 55), (67.5, 43), (70, 36), (72.5, 47), (77, 55), (87, 55)],
        "water": [(46, 62.3), (56, 62.3), (50, 65), (52, 66.5), (51, 69), (62, 70), (100, 69.5), (100, 84), (80, 85.5), (70, 87), (55, 87), (40, 84.5), (28, 82), (14, 80), (10, 77), (16, 75), (45, 74), (40, 72), (20, 70), (10, 68), (26, 66.5), (40, 65)],
        "canopies": [(15, 37, 23, 6.5), (82, 33, 27, 9), (27, 56.5, 8, 2.5), (74, 61.5, 7.5, 3)],
        "flowers": [(135, 1422, 148, 138, 214, 1330), (362, 1580, 118, 104, 432, 1502), (790, 1506, 108, 94, 768, 1410),
                    (287, 1376, 30, 44, 287, 1340)],
        "plumes": [[(318, 1440), (335, 1390), (425, 1340), (432, 1365), (370, 1420)], [(525, 1520), (570, 1450), (642, 1412), (645, 1445), (585, 1505)],
                   [(800, 1240), (860, 1248), (941, 1350), (941, 1385), (885, 1340)], [(0, 1250), (125, 1185), (135, 1215), (40, 1285), (0, 1300)]],
    },
}

for name, sc in SCENES.items():
    im = np.asarray(Image.open(os.path.join(ROOT, "sources", "travail", name + ".jpg")).convert("RGB")).astype(np.float32)
    H, W = im.shape[:2]
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    green = ((g > r * 0.62) & (g > b * 1.05) & (r < 200)).astype(np.uint8)

    def poly(pts):
        m = np.zeros((H, W), np.uint8)
        cv2.fillPoly(m, [np.array([(x * W / 100, y * H / 100) for x, y in pts], np.int32)], 1)
        return m

    rgb = im.astype(np.uint8)
    flowers = np.zeros((H, W), np.uint8)
    tags = np.zeros((H, W), np.uint8)                      # quel hibiscus : 40, 80, 120…
    data = []
    for i, (fx, fy, rx, ry, tx, ty) in enumerate(sc["flowers"]):
        zone = np.zeros((H, W), np.uint8)
        cv2.ellipse(zone, (fx, fy), (int(rx * 1.08), int(ry * 1.08)), 0, 0, 360, 1, -1)
        pistil = np.zeros((H, W), np.uint8)
        cv2.line(pistil, (fx, fy), (tx, ty), 1, max(8, rx // 6))
        cv2.circle(pistil, (tx, ty), max(10, rx // 4), 1, -1)
        red = ((r > 145) & (g < r * 0.56) & (b < r * 0.55) | (r > 70) & (g < r * 0.34) & (b < r * 0.6)).astype(np.uint8)
        yellow = ((r > 190) & (g > r * 0.45) & (b < 120)).astype(np.uint8)
        gc = np.full((H, W), cv2.GC_BGD, np.uint8)
        gc[(zone | pistil) > 0] = cv2.GC_PR_BGD
        gc[(red & zone) > 0] = cv2.GC_PR_FGD
        gc[(yellow & pistil) > 0] = cv2.GC_PR_FGD
        core = np.zeros((H, W), np.uint8)
        cv2.ellipse(core, (fx, fy), (int(rx * 0.7), int(ry * 0.7)), 0, 0, 360, 1, -1)
        gc[(core & red) > 0] = cv2.GC_FGD
        cv2.grabCut(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
        cut = (((gc == cv2.GC_FGD) | (gc == cv2.GC_PR_FGD)) & ((zone | pistil) > 0)).astype(np.uint8)
        cut &= 1 - ((g > r * 0.75) & (g > b * 1.1) & (r < 170)).astype(np.uint8)      # jamais de feuille
        cut = cv2.morphologyEx(cut, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
        n, lab, st, _ = cv2.connectedComponentsWithStats(cut)
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        keep = np.isin(lab, [k for k in range(1, n) if k == big or (st[k, cv2.CC_STAT_AREA] > 40 and pistil[lab == k].mean() > 0.6)]).astype(np.uint8)
        outline, _ = cv2.findContours(keep, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        cv2.fillPoly(flowers, outline, 1)
        one = np.zeros((H, W), np.uint8)
        cv2.fillPoly(one, outline, 1)
        tags[cv2.dilate(one, np.ones((25, 25), np.uint8)) > 0] = (i + 1) * 40
        # pivot sous la corolle, à la naissance de la tige
        data.append({"x": fx / W, "y": fy / H, "r": (max(rx, ry) * 1.2) / H, "px": fx / W, "py": (fy + ry * 0.95) / H, "ph": round(i * 1.9, 2)})
    alpha = cv2.GaussianBlur(cv2.dilate(flowers, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 0.8)
    Image.fromarray(np.dstack([alpha * 255, tags, np.zeros((H, W))]).astype(np.uint8)).save(os.path.join(ANIM, "fleurs-" + name + ".png"), optimize=True)
    hole = cv2.dilate(flowers, np.ones((9, 9), np.uint8))
    fond = cv2.inpaint(rgb, hole, 9, cv2.INPAINT_TELEA)
    Image.fromarray(fond).save(os.path.join(ANIM, "fond-" + name + ".jpg"), quality=84)
    with open(os.path.join(ANIM, "fleurs-" + name + ".json"), "w") as fh:
        json.dump(data, fh)

    grasses = np.zeros((H, W), np.uint8)
    for pts in sc["plumes"]:
        cv2.fillPoly(grasses, [np.array(pts, np.int32)], 1)
    water = poly(sc["water"]) & (1 - cv2.dilate(green, np.ones((5, 5), np.uint8))) & (1 - hole) & (1 - grasses)
    wind = np.zeros((H, W), np.float32)
    # feuillages des arbres seulement : ciel, troncs, herbes et buissons restent fixes
    for cx, cy, rx, ry in sc["canopies"]:
        e = np.zeros((H, W), np.uint8)
        cv2.ellipse(e, (int(cx * W / 100), int(cy * H / 100)), (int(rx * W / 100), int(ry * H / 100)), 0, 0, 360, 1, -1)
        leaves = cv2.dilate(green & e, np.ones((9, 9), np.uint8))
        wind = np.maximum(wind, leaves * 0.8)

    water_f = cv2.GaussianBlur(water.astype(np.float32), (0, 0), 3)
    wind_f = cv2.GaussianBlur(wind, (0, 0), 4) * (1 - np.clip(water_f * 1.4, 0, 1))
    # angle du courant par rapport à la verticale, adouci : 128 = droit vers nous
    ys, xs = zip(*sc["river"])
    rows = np.arange(H, dtype=np.float32)
    cx = np.interp(rows, [y * H / 100 for y in ys], [x * W / 100 for x in xs]).astype(np.float32)
    cx = cv2.GaussianBlur(cx.reshape(-1, 1), (1, 0), sigmaX=1, sigmaY=H * 0.011).ravel()
    ang = np.arctan(np.gradient(cx))
    flow = np.repeat(((ang / (np.pi / 2)) * 127 + 128)[:, None], W, axis=1)
    mask = np.dstack([water_f * 255, wind_f * 255, flow]).astype(np.uint8)
    small = Image.fromarray(mask).resize((W // 2, H // 2), Image.LANCZOS)
    small.save(os.path.join(ANIM, "mask-" + name + ".png"), optimize=True)
    print(name, "eau", round(float(water.mean()), 3), "feuillages", round(float(wind.mean()), 3), "fleurs", round(float(flowers.mean()), 3))
