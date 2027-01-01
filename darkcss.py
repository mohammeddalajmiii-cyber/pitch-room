"""The dark look, worked out from the light one (used by build.py).

glass.css is written for the light look. Its layout has to hold in the dark too, so every rule is opened to both, and right
after each rule that paints something comes the same rule with its colours turned for the dark. One place to edit, and the
two can't drift apart. The named colours (--ink, --accent ...) for the dark are written by hand in glass.css, in a block
that starts :root:not([data-theme="light"])."""
import re
from cssflat import split

LIGHT, DARK = '[data-theme="light"]', ':not([data-theme="light"])'
PAINT = re.compile(r"^(color|background|background-color|background-image|box-shadow|text-shadow|border(-(top|right|bottom|left|color|block|inline)(-color|-start|-end)?)?|outline(-color)?|fill|stroke|-webkit-text-fill-color)$")
COLOUR = re.compile(r"#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\([\d.,\s]+\)")

def read(c):
    if c[0] == "#":
        h = c[1:] if len(c) == 7 else "".join(x * 2 for x in c[1:])
        return [int(h[i:i + 2], 16) for i in (0, 2, 4)] + [1.0]
    v = [float(x) for x in re.findall(r"[\d.]+", c)]
    return v[:3] + [v[3] if len(v) > 3 else 1.0]

def out(r, g, b, a=1.0):
    r, g, b = (int(round(x)) for x in (r, g, b)); return "#%02X%02X%02X" % (r, g, b) if a >= 1 else "rgba(%d,%d,%d,%s)" % (r, g, b, ("%.3f" % a).rstrip("0").rstrip("."))

def turn(c, part):
    r, g, b, a = read(c); light = (.3 * r + .59 * g + .11 * b) / 255; warm = r > b + 40
    if part == "shadow":
        if light > .6: return out(255, 255, 255, min(.09, a * .08))
        if a >= 1: return out(142, 216, 203)
        if (r, g, b) == (13, 74, 69): return out(255, 255, 255, .08)
        return out(0, 0, 0, min(.55, a * 1.9))
    if part == "text":
        if warm: return out(240, 196, 120, a) if light < .8 else c
        if light > .55: return c
        if a < 1: return out(214, 236, 232, min(1, a + .15))
        if g > r + 45: return out(142, 216, 203)            # teal words
        return out(236, 245, 243) if light < .17 else out(171, 196, 192)   # main words, quiet words
    if part == "line":
        if light > .6: return out(255, 255, 255, .12)
        return out(190, 226, 219, min(.4, a + .02)) if a < 1 else out(142, 216, 203)
    # backgrounds
    if (r, g, b) == (6, 28, 27) and a < 1: return c     # a dark patch on a photo is the same in both
    if light < .16 and a < .45 and max(r, g, b) - min(r, g, b) < 12: return out(0, 0, 0, a + .14)     # the dimming behind a window stays dark
    if warm: return out(240, 196, 120, .18) if light > .75 else c
    if light > .75:
        if a < 1 and (r, g, b) == (255, 255, 255): return out(255, 255, 255, a * .08)
        k = (light - .75) / .25; return out(28 + 14 * k, 50 + 14 * k, 48 + 14 * k, a)
    if a < .45: return out(142, 216, 203, min(.3, a * 1.15))
    if light < .2 and g < r + 40: return out(15, 106, 98, a)     # near-black pills
    return c

CALM = ["inset 0 1px 0 rgba(255,255,255,.95),0 0 0 1px rgba(13,74,69,.06),0 1px 2px rgba(8,60,56,.05),0 10px 22px -16px rgba(8,60,56,.2)"]
RIM = "inset 0 1px 0 rgba(255,255,255,.95),inset 0 0 0 1px rgba(255,255,255,.55),0 1px 1px rgba(8,60,56,.05),0 4px 8px -3px rgba(8,60,56,.07),0 18px 28px -16px rgba(8,60,56,.2)"

def light(body):
    """The light look follows the laptop sample: panes let the mint through and sit a little higher. The dark keeps its own."""
    for c in CALM: body = body.replace(c, RIM)
    return body.replace("rgba(255,255,255,.86)", "rgba(255,255,255,.62)")

def rounder(s, body):
    """The sample's panes have rounder corners than the dark look's."""
    m = re.search(r"border-radius:20px(!important)?(?=;|$)", body)
    return s + "{border-radius:24px" + (m[1] or "") + "}" if m and LIGHT in s else ""

def part(prop):
    if prop.endswith("shadow"): return "shadow"
    if prop.startswith(("border", "outline")): return "line"
    return "text" if prop in ("color", "fill", "stroke", "-webkit-text-fill-color") else "back"

def dark(body):
    keep = []
    for d in split(body, ";"):
        k, _, v = d.partition(":"); k = k.strip()
        if PAINT.match(k) and "url(" not in v and COLOUR.search(v):
            n = COLOUR.sub(lambda m: turn(m[0], part(k)), v)
            if n != v: keep.append(k + ":" + n.strip())
    return ";".join(keep)

def scoped(sel):
    sel = sel.strip()
    if LIGHT in sel: return sel.replace(LIGHT, DARK)
    return ':where(html' + DARK + ') ' + sel

def css(text):
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S); res, i = [], 0
    for m in re.finditer(r"([^{}]*)\{([^{}]*)\}", text):
        sel, body = m[1], m[2]; res.append(text[i:m.start()]); i = m.end()
        lead = sel[:len(sel) - len(sel.lstrip())]; s = sel.strip()
        frame = re.fullmatch(r"(from|to|[\d.%,\s]+)", s)
        if frame or s.startswith(("@", ":root")) or DARK in s:   # dark rules written by hand pass through
            res.append(lead + s + "{" + light(body) + "}" if s.startswith(":root" + LIGHT) and DARK not in s else m[0]); continue
        res.append(lead + s.replace(LIGHT, "[data-theme]") + "{" + light(body) + "}" + rounder(s, body))
        d = dark(body)
        if d: res.append(",".join(scoped(x) for x in split(s)) + "{" + d + "}")
    return "".join(res) + text[i:]
