"""Régénère les images avec Codex CLI. Une image déjà présente dans images/ n'est pas refaite."""
import subprocess, os, concurrent.futures as cf
os.chdir(os.path.dirname(os.path.abspath(__file__)))
STYLE = ("Style: lush contemporary West African editorial illustration, bold thick gouache and screen-print shapes, "
         "visible risograph grain, rich saturated colours, confident hand-drawn outlines, maximalist but composed. "
         "Absolutely no text, no letters, no numbers, no logo, no watermark, no people.")
FL = {
 "bissap": ("deep crimson and hot pink with plum shadows", "giant red hibiscus blooms, dried hibiscus calyces, curling leaves"),
 "gingembre": ("burnt amber, tangerine and gold", "knotted ginger roots, sliced ginger suns, tall ginger lily leaves, small flames"),
 "bouye": ("turquoise, deep teal and cream", "a majestic baobab tree, hanging baobab fruits, split fruit with white pulp, moon"),
 "tamarin": ("terracotta, rust brown and ochre", "feathery tamarind leaves, curved tamarind pods, cracked red earth patterns"),
 "ananas-menthe": ("lime green, emerald and sunny yellow", "pineapples, pineapple crowns, huge mint leaves, round suns"),
 "citron-gingembre": ("lemon yellow, mint green and orange", "lemons, lemon wheels like sunbursts, ginger roots, blossoms"),
}
ING = {
 "bissap": "3 fresh red hibiscus flowers, 4 dried hibiscus calyces, 3 green leaves",
 "gingembre": "3 fresh ginger roots, 4 round ginger slices, 3 leaves",
 "bouye": "2 whole baobab fruits, 2 split baobab fruits showing cream pulp, 4 small cream pulp chunks",
 "tamarin": "4 tamarind pods, 2 cracked open pods with brown pulp, 3 feathery leaf sprigs",
 "ananas-menthe": "4 pineapple wedges, 1 whole small pineapple, 5 mint leaves",
 "citron-gingembre": "2 whole lemons, 4 lemon wheels, 2 ginger roots, 2 lemon leaves",
}
jobs = {}
for k, (col, mot) in FL.items():
    jobs["label-" + k] = f"""Subject: a flat 2D wrap-around packaging ARTWORK (not a can, not a mockup, no perspective, no border, full bleed), wide 16:9, seen perfectly flat. Palette: {col}. Motifs: {mot}. Composition: rich dense illustration along the bottom half and at the far left and right; the upper middle third of the canvas is a calm, nearly plain field of the darkest palette colour where a brand mark will be placed later. Left and right edges should visually connect. {STYLE}"""
    jobs["ing-" + k] = f"""Subject: square 1:1 sheet of separate photorealistic-illustrated 3D-looking ingredients for compositing: {ING[k]}. Each item is fully visible, well separated from the others with wide empty space around it (nothing touching or overlapping, nothing cut by the edges), slightly different rotations, glossy studio lighting, small water droplets. Background: perfectly flat solid pure blue #0000FF, no shadows, no gradient, nothing else. No blue on the items. No text, no people."""
jobs["paysage"] = f"""Subject: very wide 16:9 illustrated West African landscape at golden dusk: huge baobab silhouettes, layered terracotta hills, a winding river reflecting an enormous orange sun, hibiscus and grasses in the foreground, deep plum sky with stars at the top. Calm space in the upper left for a headline. {STYLE}"""
def run(n):
    open(f"prompts/{n}.txt","w",encoding="utf8").write(f"Generate one image with your image generation tool and save it as images/{n}.png in the current directory.\n{jobs[n]}\n")
    for attempt in (1, 2):
        if os.path.exists(f"images/{n}.png"): break
        try:
            with open(f"prompts/{n}.txt", "rb") as f:
                subprocess.run(["cmd","/c","codex","exec","-C",".","--sandbox","workspace-write","--skip-git-repo-check","--ephemeral","-"], stdin=f, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=420)
        except subprocess.TimeoutExpired: pass
        open(os.devnull,"a").write(f"{n} attempt {attempt} ok={os.path.exists(f'images/{n}.png')}\n")
with cf.ThreadPoolExecutor(max_workers=3) as ex: list(ex.map(run, jobs))
open(os.devnull,"a").write("DONE\n")
