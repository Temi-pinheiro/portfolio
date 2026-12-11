"""Turn an article's Markdown into a copy for X (or anywhere that wants plain Markdown).

    python3 scripts/article-to-x.py src/content/drafts/building-konnivo.md

Writes <slug>.x.md next to the source: no front matter, the title as a heading,
site paths made absolute, and each figure's caption as an italic line under it.
The images still have to be uploaded by hand where the editor doesn't fetch them.
"""
import re
import sys
from pathlib import Path

SITE = "https://temipinheiro.com"

src = Path(sys.argv[1])
text = src.read_text()
_, front, body = text.split("---\n", 2)
title = re.search(r'^title:\s*"(.*)"\s*$', front, re.M).group(1)
slug = src.stem


def figure(m: re.Match) -> str:
    alt, path, caption = m.group(1), m.group(2), m.group(3)
    url = SITE + path if path.startswith("/") else path
    return f"![{alt}]({url})\n\n*{caption}*" if caption else f"![{alt}]({url})"


body = re.sub(r'!\[([^\]]*)\]\(([^ )]+)(?: "([^"]*)")?\)', figure, body)
body = re.sub(r"\]\((/[^)]*)\)", lambda m: f"]({SITE}{m.group(1)})", body)
out = f"# {title}\n{body.rstrip()}\n\n---\n\nFirst published at {SITE}/articles/{slug}\n"
dest = src.with_name(f"{slug}.x.md")
dest.write_text(out)
print(dest)
