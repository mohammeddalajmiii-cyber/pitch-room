#!/usr/bin/env python3
"""Builds the site: index.html (the page) plus assets/app-<build>.js (all the app code).

The code lives in its own file so phones can keep a ready-to-run copy of it between visits (code written
inside the page is read again from scratch every time). Each build gets a new file name, so a page can
never be paired with code from another version. The last few builds' files are kept for pages that are
still open or still cached somewhere.
"""
from pathlib import Path
import time, subprocess, hashlib
import cssflat, darkcss
root = Path(__file__).parent
page = (root / "src/page.html").read_text()
config = (root / "firebase-config.js").read_text().replace("export const", "const")
rules = (root / "firestore.rules").read_text().strip()
assert "`" not in rules and "${" not in rules, "firestore.rules can't contain ` or ${"
app = (root / "src/money-engine.js").read_text() + "\n" + (root / "src/quiz.js").read_text() + "\n" + (root / "src/partners.js").read_text().replace("/*RULES*/", rules).replace("/*RULES_SHA*/", hashlib.sha256(rules.encode()).hexdigest()) + "\n" + (root / "src/clients.js").read_text() + "\n" + (root / "src/push.js").read_text() + "\n" + (root / "src/claude.js").read_text() + "\n" + (root / "src/agent.js").read_text() + "\n" + (root / "src/company.js").read_text() + "\n" + (root / "src/icons.js").read_text() + "\n" + (root / "src/send.js").read_text() + "\n" + (root / "src/skills.js").read_text() + "\n" + (root / "src/loading.js").read_text() + "\n" + "\n".join((root / f"src/{x}.js").read_text() for x in ("viewer", "alerts", "guide", "setup", "moneypages")) + "\n" + (root / "src/app.js").read_text() + "\n" + (root / "src/voice.js").read_text() + "\n" + (root / "src/plan.js").read_text() + "\n" + (root / "src/feel.js").read_text()
build_id = time.strftime("%Y%m%d%H%M%S")
name = f"assets/app-{build_id}.js"
assets = root / "assets"; assets.mkdir(exist_ok=True)
# The quotation and invoice maker (its drawing code, the brand fonts and the background map) is a file of its own,
# loaded only when someone opens a quotation or invoice. Its name follows its content, so phones keep it until it changes.
import hashlib
kit = "window.ARDENT_ASSETS = " + (root / "src/docs-assets.json").read_text().strip() + ";\n" + (root / "src/docs-kit.js").read_text()
kit_name = "assets/docs-kit-" + hashlib.sha256(kit.encode()).hexdigest()[:10] + ".js"
for old in assets.glob("docs-kit-*.js"):
    if "assets/" + old.name != kit_name: old.unlink()
(root / kit_name).write_text(kit)
(root / name).write_text(config + "\n" + f'const BUILD_ID = "{build_id}";\nconst DOCS_KIT = "{kit_name}";\n' + app)
# Shrink the code (smaller download, quicker start on phones) when esbuild is on this computer.
# Without it the site still builds and works, just a little bigger.
import shutil
esb = shutil.which("esbuild") or next((p for p in ["/opt/npm-tools/node_modules/.bin/esbuild", str(root / "node_modules/.bin/esbuild")] if Path(p).exists()), None)
if esb and not __import__("os").environ.get("NO_MINIFY"):
    r = subprocess.run([esb, str(root / name), "--minify", "--tree-shaking=true", "--format=esm", "--target=es2020,safari15", "--legal-comments=none", "--log-level=warning", "--outfile=" + str(root / name), "--allow-overwrite"], capture_output=True, text=True)
    if r.returncode: print("Couldn't shrink the code (the full-size code is used):", r.stderr.strip()[:500])
# Keep the newest 4 published builds (pages already open or cached use them) and this one.
# Local builds that were never published are removed.
import subprocess
try: published = set(subprocess.run(["git", "ls-files", "assets"], cwd=root, capture_output=True, text=True).stdout.split())
except Exception: published = None
files = sorted(assets.glob("app-*.js"))
if published is None: keep = set(f.name for f in files[-4:])
else: keep = set(sorted(f.name for f in files if "assets/" + f.name in published)[-4:])
keep.add(Path(name).name)
for f in files:
    if f.name not in keep: f.unlink()
page = page.replace("__BUILD_ID__", build_id)
# The brand look (src/redesign.css) sits on top of the page's own styles. CLASSIC=1 builds the older look without it.
import os
if not os.environ.get("CLASSIC"):
    css = (root / "src/redesign.css").read_text() + "\n" + darkcss.css((root / "src/glass.css").read_text())   # with its dark half (darkcss.py)
    css += "\n" + (root / "src/panels.css").read_text()   # the same in every theme: named colours only
    css = cssflat.css(css)   # the same rules, written so phones read them quicker (cssflat.py)
    assert page.count("</head>") == 1
    page = page.replace("</head>", "<style id=\"redesign\">\n" + css + "\n</style>\n</head>")
tag = '<script type="module">\n/*APP*/\n</script>'
assert page.count(tag) == 1, "src/page.html must contain the app script placeholder once"
page = page.replace(tag, f'<script type="module" src="{name}"></script>')
# start downloading the code while the page is still being read
fb = '<link rel="modulepreload" href="https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js">'
assert page.count(fb) == 1
page = page.replace(fb, f'<link rel="modulepreload" href="{name}">\n' + fb)
(root / "index.html").write_text(page)
print("built index.html and " + name)
