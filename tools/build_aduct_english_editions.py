#!/usr/bin/env python3
"""Build English EPUB, RTF, GPUB/Gempub, and DjVu editions from the Aduct Markdown draft.

The Markdown parts remain the editable source of truth. Dependencies for DjVu:
Python packages pypdfium2 and Pillow; Node packages used by tests/lib-browser.mjs;
DjVuLibre cjb2/djvm executables. Set CJB2 and DJVM if they are not on PATH.
"""
from __future__ import annotations

import argparse
import html
import os
import re
import shutil
import subprocess
import tempfile
import uuid
import zipfile
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DELIVERABLES = ROOT / "deliverables"
BASENAME = "Aduct_Bible_Dictionary_English_Provisional"
TITLE = "Bible Dictionary: Provisional English Translation"


def inline(text: str) -> str:
    """Small, safe Markdown inline renderer for the source's common syntax."""
    text = html.escape(text, quote=False)
    # Preserve inline code before applying emphasis.
    codes: list[str] = []
    def hold(m):
        codes.append(f'<code>{m.group(1)}</code>')
        return f"\x00CODE{len(codes)-1}\x00"
    text = re.sub(r"`([^`]+)`", hold, text)
    text = re.sub(r"\*\*(.+?)\*\*|__(.+?)__", lambda m: "<strong>" + (m.group(1) or m.group(2)) + "</strong>", text)
    text = re.sub(r"(?<!\*)\*([^*]+)\*(?!\*)|_([^_]+)_", lambda m: "<em>" + (m.group(1) or m.group(2)) + "</em>", text)
    text = re.sub(r"\[([^\]]+)\]\((https?://[^)]+)\)", r'<a href="\2">\1</a>', text)
    for i, val in enumerate(codes):
        text = text.replace(f"\x00CODE{i}\x00", val)
    return text


def md_to_html(markdown: str) -> str:
    lines = markdown.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    out: list[str] = []
    i = 0
    para: list[str] = []
    def flush_para():
        if para:
            out.append("<p>" + inline(" ".join(s.strip() for s in para)) + "</p>")
            para.clear()
    def cells(line: str) -> list[str]:
        s = line.strip().strip("|")
        return [c.strip() for c in s.split("|")]
    while i < len(lines):
        raw = lines[i]
        s = raw.strip()
        if not s:
            flush_para(); i += 1; continue
        if s.startswith("|") and i + 1 < len(lines) and re.fullmatch(r"\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*", lines[i+1]):
            flush_para()
            headers = cells(raw)
            i += 2
            out.append('<table><thead><tr>' + ''.join('<th><p>'+inline(c)+'</p></th>' for c in headers) + '</tr></thead><tbody>')
            while i < len(lines) and lines[i].strip().startswith("|"):
                row = cells(lines[i])
                row += [""] * (len(headers) - len(row))
                out.append('<tr>' + ''.join('<td><p>'+inline(c)+'</p></td>' for c in row[:len(headers)]) + '</tr>')
                i += 1
            out.append('</tbody></table>')
            continue
        hm = re.match(r"^(#{1,6})\s+(.*)$", s)
        if hm:
            flush_para(); level = min(len(hm.group(1)), 4)
            out.append(f"<h{level}>{inline(hm.group(2).strip().rstrip('#').strip())}</h{level}>")
            i += 1; continue
        if re.match(r"^(---+|\*\*\*+|___+)\s*$", s):
            flush_para(); out.append("<hr />"); i += 1; continue
        if s.startswith(">"):
            flush_para(); quote=[]
            while i < len(lines) and lines[i].strip().startswith(">"):
                quote.append(lines[i].strip()[1:].strip()); i += 1
            out.append("<blockquote><p>" + inline(" ".join(quote)) + "</p></blockquote>")
            continue
        lm = re.match(r"^\s*[-*+]\s+(.*)$", raw)
        if lm:
            flush_para(); items=[]
            while i < len(lines):
                m = re.match(r"^\s*[-*+]\s+(.*)$", lines[i])
                if not m: break
                items.append("<li><p>"+inline(m.group(1).strip())+"</p></li>"); i += 1
            out.append("<ul>"+"".join(items)+"</ul>"); continue
        om = re.match(r"^\s*\d+[.)]\s+(.*)$", raw)
        if om:
            flush_para(); items=[]
            while i < len(lines):
                m = re.match(r"^\s*\d+[.)]\s+(.*)$", lines[i])
                if not m: break
                items.append("<li><p>"+inline(m.group(1).strip())+"</p></li>"); i += 1
            out.append("<ol>"+"".join(items)+"</ol>"); continue
        para.append(s); i += 1
    flush_para()
    return "\n".join(out)


def section_text(source: str, heading_prefix: str, next_prefix: str | None = None) -> str:
    lines = source.splitlines()
    start = next((i for i, line in enumerate(lines) if line.startswith(heading_prefix)), None)
    if start is None:
        raise ValueError(f"Could not find section {heading_prefix}")
    end = len(lines)
    if next_prefix:
        end = next((i for i in range(start + 1, len(lines)) if lines[i].startswith(next_prefix)), end)
    return "\n".join(lines[start + 1:end]).strip()


def load_book_parts() -> list[tuple[str, str]]:
    addendum = (DELIVERABLES / "Aduct_visual_transcriptions_p19_p58_p125.md").read_text(encoding="utf-8")
    p19 = section_text(addendum, "## Printed page 19", "## Printed page 58")
    p58 = section_text(addendum, "## Printed page 58", "## Printed page 125")
    p125 = section_text(addendum, "## Printed page 125")
    p19 = re.sub(r"\*\*Transcription limitation:\*\*", "**Transcription limitation:**", p19)

    files = sorted(DELIVERABLES.glob("Aduct_translation_part*.md"))
    if len(files) != 57:
        raise ValueError(f"Expected 57 translation parts; found {len(files)}")
    parts = []
    for path in files:
        raw = path.read_text(encoding="utf-8")
        raw = re.sub(r"\A# .*?\n+", "", raw, count=1)
        raw = re.sub(r"\A(?:(?:- )?\*\*(?:Printed pages|Source|Status):\*\*.*\n|\s*\n)+", "", raw)
        raw = re.split(r"\n## Translation progress\b", raw, maxsplit=1)[0]
        # Page 19: include the scan-based descriptive transcription, not a repository-link placeholder.
        if path.name.endswith("part04_dictionary_p16-20.md"):
            raw = re.sub(
                r"(?<=## Page 19 — Illustrations \(visual transcription\)\n\n).*?(?=\n\n## Page 20)",
                p19, raw, flags=re.S)
        # Page 58: replace the OCR-only placeholder with the visually transcribed comparison table.
        if path.name.endswith("part15_dictionary_p56-60.md"):
            raw = re.sub(
                r"## Page 58\b.*?(?=\n## Page 59\b)",
                "## Page 58 — Parables\n\n" + p58 + "\n",
                raw, flags=re.S)
        # Page 125: include all four sections of the visually checked Gospel comparison chart.
        if path.name.endswith("part28_dictionary_p121-125.md"):
            raw = re.sub(
                r"(?<=## Page 125\n\n### Miracles of Jesus \(table\)\n\n).*?\Z",
                p125,
                raw, flags=re.S)
        raw = raw.strip()
        if not raw:
            raise ValueError(f"Empty translation part: {path.name}")
        match = re.search(r"part(\d+)_", path.stem)
        part_no = int(match.group(1)) if match else len(parts) + 1
        page_range = re.search(r"_p(\d+)-(\d+)$", path.stem)
        if part_no == 1:
            label = "Front matter, printed pp. 1–10"
        elif page_range:
            area = "Maps" if "_maps_" in path.stem else "Dictionary"
            label = f"{area}, printed pp. {page_range.group(1)}–{page_range.group(2)}"
        else:
            label = path.stem.replace("Aduct_translation_", "").replace("_", " ")
        parts.append((label, raw))
    return parts


def page_html(title: str, body: str, css_href: str = "styles.css") -> str:
    return ('<?xml version="1.0" encoding="utf-8"?>\n'
            '<!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" lang="en" xml:lang="en">'
            '<head><meta charset="utf-8"/><title>'+html.escape(title)+'</title>'
            '<link rel="stylesheet" type="text/css" href="'+css_href+'"/></head>'
            '<body><main>'+body+'</main></body></html>')


CSS = """html { font-family: Georgia, 'Noto Serif', serif; color: #202a35; line-height: 1.48; }
body { margin: 0; padding: 0; } main { max-width: 46em; margin: 0 auto; padding: 1.2em; }
h1 { font-size: 1.8em; color: #173b5f; border-bottom: 2px solid #b48439; padding-bottom: .25em; }
h2 { font-size: 1.35em; color: #173b5f; margin-top: 1.6em; }
h3 { font-size: 1.12em; color: #7a5420; margin: 1.25em 0 .4em; }
h4 { font-size: 1em; color: #7a5420; }
p { margin: .5em 0 .8em; } li p { margin: .25em 0; }
table { border-collapse: collapse; width: 100%; margin: 1em 0; font-size: .86em; }
th, td { border: 1px solid #aab4bd; padding: .25em .35em; vertical-align: top; }
th { background: #e9eef2; color: #173b5f; text-align: left; }
th p, td p { margin: 0; }
blockquote { border-left: 3px solid #b48439; padding-left: 1em; color: #4d5965; }
hr { border: 0; border-top: 1px solid #bcc5cc; margin: 1.5em 0; }
a { color: #245d8c; } code { font-family: monospace; }
@media print { body { background: white; } h1,h2,h3 { break-after: avoid; } tr { break-inside: avoid; } }
"""


def build_intro() -> str:
    return """<h1>Bible Dictionary</h1>
<h2>Provisional English translation</h2>
<p><strong>Source:</strong> An Amharic Bible dictionary published by the Ethiopian Bible Society; translated from a scanned 287-page copy and its OCR transcript.</p>
<p><strong>Edition status:</strong> This is a provisional, OCR-assisted English draft. It covers the source’s printed pages 1–287 and has not received independent, qualified Amharic–English review. Names, references, measures, theological wording, damaged OCR passages, illustration captions and map labels may contain errors or omissions. Do not treat this edition as a verified scholarly translation.</p>
<p>Visual notes for the clothing illustrations on printed page 19 and visually transcribed tables on pages 58 and 125 are incorporated at their corresponding locations. The map appendix is represented only by OCR-recoverable titles and labels; the maps and their place names still need visual verification.</p>
<p>The source preface credits contributors from various churches and organizations. Individual translator/editor credits were not identified in the available scan.</p>
<p><em>All printed-page references below refer to the original source, not pagination in this reflowable or typeset English edition.</em></p>"""


def build_epub(parts: list[tuple[str, str]], epub_path: Path) -> list[str]:
    chapters = [("About this English edition", build_intro())]
    for idx, (label, markdown) in enumerate(parts, 1):
        chapters.append((f"Part {idx:02d} — {label}", f"<h1>Part {idx:02d}</h1>\n" + md_to_html(markdown)))
    uid = str(uuid.uuid5(uuid.NAMESPACE_URL, "https://arena.ai/deliverables/"+BASENAME))
    opf_manifest = ['<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>',
                    '<item id="css" href="styles.css" media-type="text/css"/>']
    spine = []
    nav = ['<ol>']
    names = []
    for i, (chapter_title, _) in enumerate(chapters):
        name = f"chapter{i:02d}.xhtml"
        names.append(name)
        opf_manifest.append(f'<item id="c{i:02d}" href="{name}" media-type="application/xhtml+xml"/>')
        spine.append(f'<itemref idref="c{i:02d}"/>')
        nav.append(f'<li><a href="{name}">{html.escape(chapter_title)}</a></li>')
    nav.append('</ol>')
    opf = f'''<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="en">
 <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:identifier id="bookid">urn:uuid:{uid}</dc:identifier><dc:title id="title">{html.escape(TITLE)}</dc:title>
  <dc:language>en</dc:language><dc:publisher>Ethiopian Bible Society (original publisher)</dc:publisher>
  <dc:description>Provisional OCR-assisted English draft of a scanned Amharic Bible dictionary. Not independently reviewed.</dc:description>
  <meta property="dcterms:modified">2026-11-17T00:00:00Z</meta>
 </metadata><manifest>{''.join(opf_manifest)}</manifest><spine>{''.join(spine)}</spine>
</package>'''
    with zipfile.ZipFile(epub_path, 'w') as z:
        info = zipfile.ZipInfo('mimetype'); info.compress_type = zipfile.ZIP_STORED
        z.writestr(info, 'application/epub+zip')
        z.writestr('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
        z.writestr('OEBPS/content.opf', opf)
        z.writestr('OEBPS/styles.css', CSS)
        nav_body = '<nav epub:type="toc" id="toc"><h1>Contents</h1>'+''.join(nav[1:-1])+'</nav>'
        nav_doc = page_html('Contents', nav_body).replace('<html xmlns="http://www.w3.org/1999/xhtml"', '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"')
        z.writestr('OEBPS/nav.xhtml', nav_doc)
        for i, ((chapter_title, body), name) in enumerate(zip(chapters, names)):
            z.writestr('OEBPS/'+name, page_html(chapter_title, body))
    return [body for _, body in chapters]


class RtfWriter(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self._skip = 0
        self._in_cell = False
    def emit_text(self, text: str):
        for ch in text:
            code = ord(ch)
            if ch == '\\': self.parts.append(r'\\')
            elif ch == '{': self.parts.append(r'\{')
            elif ch == '}': self.parts.append(r'\}')
            elif ch == '\n': self.parts.append(' ')
            elif 32 <= code < 127: self.parts.append(ch)
            elif code <= 0xFFFF:
                self.parts.append(r'\u'+str(code if code < 32768 else code-65536)+'?')
            else:
                code -= 0x10000
                for unit in (0xD800 + (code >> 10), 0xDC00 + (code & 0x3FF)):
                    self.parts.append(r'\u'+str(unit if unit < 32768 else unit-65536)+'?')
    def handle_starttag(self, tag, attrs):
        if tag in ('script','style'): self._skip += 1
        if self._skip: return
        if tag in ('h1','h2','h3','h4'):
            self.parts.append(r'\par\sb180\sa80\b\keepn ')
            self.parts.append(r'\fs'+('34' if tag=='h1' else '28' if tag=='h2' else '23')+' ')
        elif tag == 'p': self.parts.append(r'\par\sa110 ')
        elif tag == 'li': self.parts.append(r'\par\li360 \bullet\tab ')
        elif tag == 'br': self.parts.append(r'\line ')
        elif tag in ('strong','b'): self.parts.append(r'\b ')
        elif tag in ('em','i'): self.parts.append(r'\i ')
        elif tag == 'code': self.parts.append(r'\f1 ')
        elif tag == 'td' or tag == 'th':
            if self._in_cell: self.parts.append(r'\tab ')
            self._in_cell = True
        elif tag == 'tr': self._in_cell = False
        elif tag == 'hr': self.parts.append(r'\par\brdrb\brdrs\par ')
    def handle_endtag(self, tag):
        if tag in ('script','style'):
            self._skip = max(0, self._skip-1); return
        if self._skip: return
        if tag in ('h1','h2','h3','h4'): self.parts.append(r'\b0\fs22\par ')
        elif tag in ('strong','b'): self.parts.append(r'\b0 ')
        elif tag in ('em','i'): self.parts.append(r'\i0 ')
        elif tag == 'code': self.parts.append(r'\f0 ')
        elif tag in ('td','th'): pass
        elif tag == 'tr': self.parts.append(r'\par\sa60 ')
        elif tag in ('p','li','blockquote'): self.parts.append(r'\par ')
    def handle_data(self, data):
        if not self._skip: self.emit_text(data)
    def result(self):
        return r'{\rtf1\ansi\deff0\uc1{\fonttbl{\f0 Georgia;}{\f1 Courier New;}}\viewkind4\widowctrl\fs22\f0\sa120 ' + ''.join(self.parts) + '}'


def build_rtf(parts: list[tuple[str, str]], path: Path):
    html_parts = [build_intro()]
    for idx, (label, markdown) in enumerate(parts, 1):
        html_parts.append(f'<h1>Part {idx:02d} — {inline(label)}</h1>'+md_to_html(markdown))
    writer = RtfWriter(); writer.feed('<html><body>'+''.join(html_parts)+'</body></html>')
    path.write_text(writer.result(), encoding='ascii', newline='')


def render_pdf(html_path: Path, pdf_path: Path):
    js = r'''import { readFile } from 'node:fs/promises';
import { browserDeps, withBrowser } from './tests/lib-browser.mjs';
const html = await readFile(process.env.ADUCT_HTML, 'utf8');
const deps = await browserDeps(); if (!deps) throw new Error('Browser dependencies missing');
await withBrowser(deps, async browser => { const page = await browser.newPage();
 await page.setContent(html, {waitUntil:'load'});
 await page.pdf({path:process.env.ADUCT_PDF, format:'Letter', printBackground:true,
   preferCSSPageSize:false, margin:{top:'0.62in',bottom:'0.62in',left:'0.7in',right:'0.7in'}});
});'''
    env = dict(os.environ, ADUCT_HTML=str(html_path), ADUCT_PDF=str(pdf_path))
    subprocess.run(['node', '--input-type=module', '-e', js], cwd=ROOT, env=env, check=True)


def build_djvu(parts: list[tuple[str, str]], out: Path):
    try:
        import pypdfium2 as pdfium
        from PIL import Image
    except ImportError as exc:
        raise SystemExit('DjVu rendering requires pypdfium2 and Pillow in the active Python environment') from exc
    cjb2 = os.environ.get('CJB2') or shutil.which('cjb2')
    djvm = os.environ.get('DJVM') or shutil.which('djvm')
    if not cjb2 or not djvm:
        raise SystemExit('DjVuLibre cjb2 and djvm are required (set CJB2 and DJVM if not on PATH)')
    body = build_intro() + ''.join(f'<h1>Part {i:02d} — {inline(label)}</h1>'+md_to_html(md) for i,(label,md) in enumerate(parts,1))
    print_css = CSS + "\n@page { size: Letter; margin: 0.62in 0.7in; } body { font-size: 10pt; } table { font-size: 7.4pt; } h1 { font-size: 20pt; } h2 { font-size: 15pt; } h3 { font-size: 11.5pt; }"
    full_html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>'+html.escape(TITLE)+'</title><style>'+print_css+'</style></head><body><main>'+body+'</main></body></html>'
    with tempfile.TemporaryDirectory(prefix='aduct-edition-') as td:
        td = Path(td); html_file=td/'book.html'; pdf_file=td/'book.pdf'; html_file.write_text(full_html, encoding='utf-8')
        render_pdf(html_file, pdf_file)
        doc = pdfium.PdfDocument(str(pdf_file))
        pages_dir = td/'pages'; pages_dir.mkdir()
        for i in range(len(doc)):
            page = doc[i]
            image = page.render(scale=150/72).to_pil().convert('RGB')
            image.thumbnail((760,1150), Image.Resampling.LANCZOS)
            canvas = Image.new('RGB',(900,1350),'white')
            canvas.paste(image,((900-image.width)//2,(1350-image.height)//2))
            pbm = pages_dir/f'page_{i+1:05d}.pbm'
            canvas.convert('L').point(lambda v: 0 if v < 200 else 255).convert('1').save(pbm)
            subprocess.run([cjb2,'-lossy',str(pbm),str(pages_dir/f'page_{i+1:05d}.djvu')],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
            if (i+1)%50==0: print(f'Encoded {i+1}/{len(doc)} DjVu pages')
        doc.close()
        pages=sorted(pages_dir.glob('page_*.djvu'))
        chunk_files=[]
        for off in range(0,len(pages),500):
            part=td/f'chunk_{len(chunk_files):03d}.djvu'
            subprocess.run([djvm,'-c',str(part),*map(str,pages[off:off+500])],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
            chunk_files.append(part)
        out.parent.mkdir(parents=True,exist_ok=True)
        if len(chunk_files)==1: shutil.copyfile(chunk_files[0],out)
        else: subprocess.run([djvm,'-c',str(out),*map(str,chunk_files)],check=True)
        print(f'DjVu pages={len(pages)} bytes={out.stat().st_size}')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--djvu',action='store_true',help='also generate fixed-layout DjVu (requires rendering tools)')
    args=parser.parse_args()
    DELIVERABLES.mkdir(exist_ok=True)
    parts=load_book_parts()
    epub=DELIVERABLES/f'{BASENAME}.epub'
    epub_bodies=build_epub(parts,epub)
    rtf=DELIVERABLES/f'{BASENAME}.rtf'; build_rtf(parts,rtf)
    gpub=DELIVERABLES/f'{BASENAME}.gpub'
    subprocess.run(['python3',str(ROOT/'tools/epub2gpub.py'),str(epub),'--out',str(gpub),'--images'],cwd=ROOT,check=True)
    gempub=DELIVERABLES/f'{BASENAME}.gempub'; shutil.copyfile(gpub,gempub)
    if args.djvu: build_djvu(parts,DELIVERABLES/f'{BASENAME}.djvu')
    print('Created:')
    for p in (rtf,epub,gpub,gempub): print(f'  {p.name}: {p.stat().st_size} bytes')
    if args.djvu:
        p=DELIVERABLES/f'{BASENAME}.djvu'; print(f'  {p.name}: {p.stat().st_size} bytes')

if __name__=='__main__': main()
