"""Régénère les images avec Codex CLI. Une image déjà présente dans images/ n'est pas refaite."""
import subprocess, os, concurrent.futures as cf
os.chdir(os.path.dirname(os.path.abspath(__file__)))
BASE = ("Subject: a single custom hand-lettered display wordmark for packaging, in the same family as a chunky, rounded, bouncy "
        "1970s West African poster lettering: very fat cream letters (#fff3e0), slightly arched and playful baseline, with a solid deep plum "
        "(#3f0d44) offset block shadow and a thin inner detail line in {accent}. One small integrated ornament only: {orn}. "
        "Flat vector-like screen print finish, crisp edges. The wordmark fills most of a square 1:1 canvas. "
        "Background: perfectly flat solid pure blue #0000FF, no gradient, no texture, no shadow on the background, no blue anywhere in the lettering. "
        "No other text, no logo, no mockup, no frame.\n"
        "THE TEXT MUST BE SPELLED EXACTLY: {spell}")
JOBS = {
    "bissap": ("hot pink (#ff3d7f)", "a small red hibiscus flower tucked on one letter", "one line: BISSAP (letters B-I-S-S-A-P)"),
    "gingembre": ("tangerine orange (#ff8a1f)", "a small ginger slice replacing a dot or sitting on one letter", "one line: GINGEMBRE (letters G-I-N-G-E-M-B-R-E)"),
    "bouye": ("turquoise (#27c7ba)", "a tiny baobab tree silhouette above one letter", "one line: BOUYE (letters B-O-U-Y-E)"),
    "tamarin": ("terracotta (#e0642a)", "a curved tamarind pod underlining the word", "one line: TAMARIN (letters T-A-M-A-R-I-N)"),
    "ananas-menthe": ("lime green (#a6e22e)", "a small pineapple crown and one mint leaf", "two stacked lines: ANANAS on the first line, MENTHE on the second line"),
    "citron-gingembre": ("sunshine yellow (#ffd21a)", "a small lemon wheel", "two stacked lines: CITRON on the first line, GINGEMBRE on the second line"),
}
def run(k):
    accent, orn, spell = JOBS[k]
    n = "name-" + k
    open(f"prompts/{n}.txt", "w", encoding="utf8").write(f"Generate one image with your image generation tool and save it as images/{n}.png in the current directory.\n" + BASE.format(accent=accent, orn=orn, spell=spell) + "\n")
    for attempt in (1, 2):
        if os.path.exists(f"images/{n}.png"): break
        try:
            with open(f"prompts/{n}.txt", "rb") as f:
                subprocess.run(["cmd", "/c", "codex", "exec", "-C", ".", "--sandbox", "workspace-write", "--skip-git-repo-check", "--ephemeral", "-"], stdin=f, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=420)
        except subprocess.TimeoutExpired: pass
        open(os.devnull, "a").write(f"{n} attempt {attempt} ok={os.path.exists(f'images/{n}.png')}\n")
with cf.ThreadPoolExecutor(max_workers=3) as ex: list(ex.map(run, JOBS))
open(os.devnull, "a").write("DONE\n")
