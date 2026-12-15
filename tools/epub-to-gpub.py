#!/usr/bin/env python3
"""Build a GPUB (gempub) ebook from an EPUB.

GPUB spec v1.0.1 (gpub.colorfield.space): zip archive containing
- index.gmi (required; gemtext ToC; reading order = link order)
- metadata.txt (optional but recommended; title + gpubVersion required there)
- chapter .gmi files (text/gemini gemtext)
- images (optional; cover referenced from metadata.txt)
MIME: application/gpub+zip, extension .gpub
"""
import re, sys, zipfile, posixpath, html
from html.parser import HTMLParser
from xml.etree import ElementTree as ET

NS = {
    "opf": "http://www.idpf.org/2007/opf",
    "dc": "http://purl.org/dc/elements/1.1/",
    "x": "http://www.w3.org/1999/xhtml",
}

class Gemtext(HTMLParser):
    """Minimal xhtml -> gemtext converter."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.buf = [], []
        self.skip = 0
        self.block = ("p","div","br","li","tr","section","article")
        self.heads = ("h1","h2","h3","h4","h5","h6")
        self.cur_head = None
    def flush(self):
        t = re.sub(r"[ \t]+", " ", "".join(self.buf)).strip()
        self.buf = []
        if not t: return
        if self.cur_head:
            lvl = int(self.cur_head[1]); lvl = min(lvl, 3)
            self.out.append("#"*lvl + " " + t)
            self.cur_head = None
        else:
            self.out.append(t)
    def handle_starttag(self, tag, attrs):
        if tag in ("script","style"): self.skip += 1
        if self.skip: return
        if tag in self.block: self.flush()
        elif tag in self.heads:
            self.flush(); self.cur_head = tag
        elif tag == "img":
            alt = dict(attrs).get("alt","")
            if alt: self.buf.append(f"[Image: {alt}] ")
    def handle_endtag(self, tag):
        if tag in ("script","style"):
            self.skip = max(0, self.skip-1); return
        if self.skip: return
        if tag in self.heads or tag in self.block: self.flush()
    def handle_data(self, data):
        if not self.skip: self.buf.append(data)
    def close(self):
        super().close(); self.flush()

def qname(t): return t.rsplit("}",1)[-1]

def main(epub_path, gpub_path):
    zin = zipfile.ZipFile(epub_path)
    names = set(zin.namelist())
    # locate OPF
    try:
        cont = ET.fromstring(zin.read("META-INF/container.xml"))
        rootfile = [e for e in cont.iter() if qname(e.tag)=="rootfile"][0]
        opf_path = rootfile.attrib["full-path"]
    except Exception:
        opf_path = next(n for n in names if n.endswith(".opf"))
    base = posixpath.dirname(opf_path)
    opf = ET.fromstring(zin.read(opf_path))
    def full(p): return posixpath.normpath(posixpath.join(base, p)) if base else p
    # metadata
    meta = {}
    for e in opf.iter():
        q = qname(e.tag)
        if q in ("title","creator","language","publisher","date","description") and e.text:
            meta.setdefault(q, e.text.strip())
    # manifest + spine
    manifest = {e.attrib["id"]: e.attrib for e in opf.iter() if qname(e.tag)=="item"}
    spine_ids = [e.attrib["idref"] for e in opf.iter() if qname(e.tag)=="itemref"]
    spine = [manifest[i]["href"] for i in spine_ids if i in manifest
             and "html" in manifest[i].get("media-type","")]
    # cover
    cover_src = None
    for i,e in manifest.items():
        props = e.get("properties","")
        if "cover-image" in props:
            cover_src = full(e["href"]); break
    if not cover_src:
        for i,e in manifest.items():
            if "cover" in e["href"].lower() and e.get("media-type","").startswith("image/"):
                cover_src = full(e["href"]); break
    # chapters
    chapters, used = [], {}
    for n, href in enumerate(spine, 1):
        p = full(href)
        if p not in names: continue
        try:
            data = zin.read(p).decode("utf-8", "replace")
        except KeyError:
            continue
        conv = Gemtext(); conv.feed(data); conv.close()
        lines = [l for l in conv.out if l]
        if not lines: continue
        # chapter title from first heading, else filename
        title = next((l.lstrip("# ") for l in lines if l.startswith("#")), None)
        if not title:
            title = posixpath.splitext(posixpath.basename(href))[0].replace("_"," ").replace("-"," ")
            title = re.sub(r"\s+"," ",title).strip() or f"Chapter {n}"
        fname = f"chapters/ch{len(chapters)+1:04d}.gmi"
        body = []
        for l in lines:
            if l.startswith("#"): body.append(l)
            else: body.append(l); body.append("")  # gemtext: blank line between paragraphs
        chapters.append((title, fname, "\n".join(body).strip()+"\n"))
    # cover bytes
    cover_name = None
    if cover_src and cover_src in names:
        ext = posixpath.splitext(cover_src)[1].lower()
        if ext in (".jpg",".jpeg",".png"):
            cover_name = "cover" + (".jpg" if ext in (".jpg",".jpeg") else ".png")
    # write gpub zip (deflate -9)
    with zipfile.ZipFile(gpub_path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        md = [
            f"title: {meta.get('title','Untitled')}",
            "gpubVersion: 1.0.1",
            f"author: {meta.get('creator','Unknown')}",
            f"language: {meta.get('language','en')}",
        ]
        if cover_name: md.append(f"cover: {cover_name}")
        md.append("index: index.gmi")
        z.writestr("metadata.txt", "\n".join(md)+"\n")
        idx = [f"# {meta.get('title','Untitled')}", "", "Table of contents", ""]
        for title, fname, _ in chapters:
            idx.append(f"=> {fname} {title}")
        z.writestr("index.gmi", "\n".join(idx)+"\n")
        for title, fname, text in chapters:
            z.writestr(fname, text)
        if cover_name:
            z.writestr(cover_name, zin.read(cover_src))
    print(f"chapters={len(chapters)} cover={'yes' if cover_name else 'no'}")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
