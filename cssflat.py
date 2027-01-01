"""Makes the stylesheets quicker for the browser without changing what they mean (used by build.py).

`html[data-theme="light"] :is(.a,.b)` ends in a group, and a browser tests such a rule against every element on the page.
`html[data-theme="light"] .a,html[data-theme="light"] .b` is only tested against elements with that class.
:is() gives the whole group the weight of its heaviest part, so a lighter part is padded with :not() of a name nothing
uses: every rule keeps its exact weight, and the same rule wins as before."""
import re

def split(s, sep=","):
    out, depth, cur, q = [], 0, "", ""
    for c in s:
        if q:
            q = "" if c == q else q
        elif c in "\"'":
            q = c
        elif c in "([":
            depth += 1
        elif c in ")]":
            depth -= 1
        if c == sep and not depth and not q:
            out.append(cur); cur = ""
        else:
            cur += c
    return out + [cur]

def weight(s):
    """(ids, classes, tags) of one selector; None when it holds something this doesn't count"""
    a = b = c = 0
    while True:
        m = re.search(r":(is|not|has|where)\(", s)
        if not m:
            break
        i, d = m.end(), 1
        while d:
            d += {"(": 1, ")": -1}.get(s[i], 0); i += 1
        if m[1] != "where":
            w = [weight(x) for x in split(s[m.end():i - 1])]
            if None in w:
                return None
            x = max(w); a += x[0]; b += x[1]; c += x[2]
        s = s[:m.start()] + s[i:]
    s, n = re.subn(r"\[[^\]]*\]", "", s); b += n
    if "::" in s or "\\" in s or "(" in s.replace(":nth-child(", ""):
        return None
    s, n = re.subn(r":nth-child\([^)]*\)", "", s); b += n
    s, n = re.subn(r":[\w-]+", "", s); b += n
    s, n = re.subn(r"#[\w-]+", "", s); a += n
    s, n = re.subn(r"\.[\w-]+", "", s); b += n
    return a, b, c + len(re.findall(r"[A-Za-z][\w-]*", s))

def flat(sel):
    """one selector -> the list of plain ones that means the same"""
    d, start, q = 0, None, ""
    for i, ch in enumerate(sel):   # the last :is( that isn't inside another bracket
        if q:
            q = "" if ch == q else q; continue
        if ch in "\"'":
            q = ch
        if ch in "([":
            if not d and sel[:i + 1].endswith(":is("):
                start = i + 1
            d += 1
        elif ch in ")]":
            d -= 1
            if not d and start and start > 0:
                end, last = i, start; start = -1
    if start is None:
        return [sel]
    head, body, tail = sel[:last - 4], sel[last:end], sel[end + 1:]
    if re.search(r"[\s>+~]", re.sub(r"\([^()]*(\([^()]*\)[^()]*)*\)|\[[^\]]*\]", "", tail)):
        return [sel]   # the group isn't the element itself, so the browser already skips quickly
    if head and head[-1] not in " >+~":
        return [sel]
    parts = [x.strip() for x in split(body)]; w = [weight(x) for x in parts]
    if None in w or (any(re.search(r"[\s>+~]", re.sub(r"\([^()]*\)|\[[^\]]*\]", "", x)) for x in parts) and head.strip() not in ('html[data-theme="light"]', 'html[data-theme]', 'html:not([data-theme="light"])')):
        return [sel]
    top = max(w)
    out = []
    for x, y in zip(parts, w):
        # the padding sits at the end of the part: an id, class or tag nobody uses
        z = [t - u for t, u in zip(top, y)]
        if min(z) < 0:
            return [sel]
        out.append(head + x + ":not(#_x)" * z[0] + ":not(._x)" * z[1] + ":not(x-x)" * z[2] + tail)
    return out

def css(text):
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    def rule(m):
        sel = m[2]
        if ":is(" not in sel or sel.lstrip().startswith("@"):
            return m[0]
        return m[1] + ",".join(y for x in split(sel.strip()) for y in flat(x.strip())) + "{"
    return re.sub(r"(^|[{};])([^{};]*)\{", rule, text)
