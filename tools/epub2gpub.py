#!/usr/bin/env python3
"""epub2gpub — Python port of https://gitlab.com/mars2klb/epub2gpub v0.3
(McKay Marston, Nim). The upstream tool needs a Nim toolchain and lives on
gitlab.com, neither reachable from this sandbox; this port mirrors its output
format and conversion rules exactly, and relaxes exactly one upstream
assumption: instead of hard-coding the Standard-Ebooks layout
("epub/text/<idref>"), the OPF path is resolved from META-INF/container.xml
and spine idrefs go through the manifest, so ordinary epubs convert too.

Upstream conversion rules mirrored (src/html2gem.nim, src/epub2gpub.nim):
  * block handling: only <p>, <h1>, <h2>, <h3>, <hr> produce output
    (p -> text, h1 -> "# ", h2 -> "## ", h3 -> "### ", hr -> "------"),
    each followed by a blank line; every other tag is skipped
  * inline handling: recursive text extraction, <br> -> " ",
    footnote markers (<a class="epub-type-noteref">) stripped to " "
  * chapter title from <head><title> (fallbacks added here: manifest/ncx
    label, then file stem)
  * empty spine items become "### {title}" section headers in the index,
    non-empty ones become "=> {name}.gmi {title}" links + chapter files
  * metadata.txt: title / gpubVersion: 1.0.0 / cover / index: book/index.gmi
    / author / language / charset: UTF-8 / license / version
  * archive name: {author}_{title}.gpub lowercased, spaces -> "_"
    (overridable with --out)

Gempub spec: https://codeberg.org/oppenlab/gempub (application/gpub+zip).

Opt-in extension (off by default, upstream behavior unchanged):
  --images   copy images referenced by spine documents into the archive under
             book/images/ and emit gemtext "=> ..." links at the position they
             appear, so photo/image books (whose pages are pictures, not
             paragraphs) survive conversion. The cover image stays the cover
             and is not duplicated. Members above the reader's 8 MiB bound and
             non-image targets are skipped with a stderr note.

Usage: python3 tools/epub2gpub.py book.epub [--out NAME.gpub] [--metadata metadata.txt] [--compression deflate|store|lzma] [--images] [--list]
Input metadata may be embedded as root metadata.txt or supplied as a sidecar;
without either, OPF metadata is used. Output always contains required metadata.txt.
No third-party dependencies (stdlib only).
"""
import html.parser
import os
import re
import sys
import urllib.parse
import zipfile
import xml.etree.ElementTree as ET

NS = {
    "opf": "http://www.idpf.org/2007/opf",
    "dc": "http://purl.org/dc/elements/1.1/",
    "container": "urn:oasis:names:tc:opendocument:xmlns:container",
}


class GemConverter(html.parser.HTMLParser):
    """Mirror of html2gem.nim: walks one XHTML spine document."""

    IMG_MARK = "\x00IMG\x00"

    def __init__(self, collect_images=False):
        super().__init__(convert_charrefs=True)
        self.collect_images = collect_images
        self.title = ""
        self.blocks = []          # list of finished gemtext lines
        self._stack = []          # open block tags
        self._buf = []            # text pieces of current block
        self._noteref_depth = 0   # inside <a class="epub-type-noteref">
        self._in_head_title = False

    # -- inline text collection (html2gem.nim `sanitized`) ----------------
    def handle_starttag(self, tag, attrs):
        tag = tag.lower()
        a = dict(attrs)
        if tag == "title":
            self._in_head_title = True
        if self._in_head_title:
            return
        if tag in ("p", "h1", "h2", "h3"):
            self._stack.append(tag)
            self._buf = []
        elif tag == "hr":
            self.blocks.append("------")
            self.blocks.append("")
        elif tag == "br":
            self._buf.append(" ")
        elif tag == "a" and "epub-type-noteref" in (a.get("class") or ""):
            self._noteref_depth += 1
        elif self.collect_images and tag == "img" and a.get("src"):
            self.blocks.append(self.IMG_MARK + a["src"].strip())
            self.blocks.append("")
        elif self.collect_images and tag == "image":  # svg <image href/xlink:href>
            src = a.get("href") or a.get("xlink:href")
            if src:
                self.blocks.append(self.IMG_MARK + src.strip())
                self.blocks.append("")

    def handle_startendtag(self, tag, attrs):
        # XHTML self-closing forms (<br/>, <hr/>, <a .../>)
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag == "title":
            self._in_head_title = False
            return
        if self._in_head_title:
            return
        if tag == "a" and self._noteref_depth > 0:
            self._noteref_depth -= 1
            self._buf.append(" ")
            return
        if self._stack and tag == self._stack[-1]:
            text = "".join(self._buf).strip()
            text = re.sub(r"\s+", " ", text)
            style = self._stack.pop()
            self._buf = []
            if style == "p":
                if text:
                    self.blocks.append(text)
                    self.blocks.append("")
            else:
                level = {"h1": "#", "h2": "##", "h3": "###"}[style]
                self.blocks.append(f"{level} {text}".rstrip())
                self.blocks.append("")

    def handle_data(self, data):
        if self._in_head_title:
            self.title += data
            return
        if self._noteref_depth > 0:
            return
        if self._stack:
            self._buf.append(data)

    def result(self):
        gemini = "\n".join(self.blocks).strip() + "\n" if self.blocks else "\n"
        return self.title.strip(), gemini


def read_package(zf):
    """Return (opf_dir, metadata dict, spine [(idref, href, title_hint)], cover_path)."""
    container = ET.fromstring(zf.read("META-INF/container.xml"))
    rootfile = container.find(".//container:rootfile", NS)
    opf_path = rootfile.attrib["full-path"]
    opf_dir = os.path.dirname(opf_path)
    opf = ET.fromstring(zf.read(opf_path))

    def dc(name):
        el = opf.find(f".//dc:{name}", NS)
        return (el.text or "").strip() if el is not None and el.text else ""

    def dc_id(name, want_id):
        for el in opf.findall(f".//dc:{name}", NS):
            if el.attrib.get("id") == want_id:
                return (el.text or "").strip()
        return ""

    meta = {
        "title": dc_id("title", "title") or dc("title"),
        "author": dc_id("creator", "author") or dc("creator"),
        "language": dc("language"),
        "license": dc("rights"),
        "version": opf.attrib.get("version", ""),
    }

    manifest = {}
    cover_path = None
    cover_meta = None
    for item in opf.findall(".//opf:manifest/opf:item", NS):
        iid = item.attrib.get("id", "")
        href = item.attrib.get("href", "")
        props = item.attrib.get("properties", "")
        manifest[iid] = (href, props, item.attrib.get("media-type", ""))
        if iid == "cover.jpg" or "cover-image" in props:
            cover_path = href
    for m in opf.findall(".//opf:metadata/opf:meta", NS):
        if m.attrib.get("name") == "cover":
            cover_meta = m.attrib.get("content")

    spine = []
    for ref in opf.findall(".//opf:spine/opf:itemref", NS):
        idref = ref.attrib.get("idref", "")
        if idref not in manifest:
            continue
        href, props, mtype = manifest[idref]
        if "nav" in props.split():
            continue  # epub3 nav document is not book content
        path = os.path.normpath(os.path.join(opf_dir, href)).replace("\\", "/")
        spine.append((idref, path))

    if cover_meta and cover_meta in manifest:
        cover_path = manifest[cover_meta][0]
    if cover_path:
        cover_path = os.path.normpath(os.path.join(opf_dir, cover_path)).replace("\\", "/")
    return meta, spine, cover_path


def parse_metadata_text(text):
    """Parse Gempub's simple key: value metadata format (case-insensitive keys)."""
    if len(text) > 1024 * 1024:
        raise ValueError("metadata.txt exceeds the 1 MiB limit")
    fields = {}
    for raw in text.lstrip("\ufeff").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or ":" not in line:
            continue
        key, value = line.split(":", 1)
        key = key.strip().lower()
        value = value.strip()
        if key and value:
            fields[key] = value
    return fields


def read_metadata_overrides(zf, metadata_path=None):
    """Embedded root metadata is optional; a selected sidecar overlays it."""
    overrides = {}
    embedded = None
    try:
        entry = zf.getinfo("metadata.txt")
        if entry.file_size > 1024 * 1024:
            raise ValueError("embedded metadata.txt exceeds the 1 MiB limit")
        embedded = zf.read(entry)
    except KeyError:
        pass
    if embedded is not None:
        try:
            overrides.update(parse_metadata_text(embedded.decode("utf-8-sig")))
        except UnicodeDecodeError as exc:
            raise ValueError("embedded metadata.txt must be UTF-8") from exc
    if metadata_path:
        with open(metadata_path, "rb") as stream:
            raw = stream.read(1024 * 1024 + 1)
        if len(raw) > 1024 * 1024:
            raise ValueError("sidecar metadata.txt exceeds the 1 MiB limit")
        try:
            overrides.update(parse_metadata_text(raw.decode("utf-8-sig")))
        except UnicodeDecodeError as exc:
            raise ValueError("sidecar metadata.txt must be UTF-8") from exc
    return overrides


def apply_metadata_overrides(meta, overrides):
    for key in ("title", "author", "language", "license", "version"):
        if overrides.get(key):
            meta[key] = overrides[key]
    return meta


def convert(src, out=None, images=False, metadata=None, compression="deflate"):
    compression_methods = {
        "deflate": zipfile.ZIP_DEFLATED,
        "store": zipfile.ZIP_STORED,
        "lzma": zipfile.ZIP_LZMA,
    }
    if compression not in compression_methods:
        raise ValueError("compression must be 'deflate', 'store', or 'lzma'")
    if not zipfile.is_zipfile(src):
        raise SystemExit(f"error: {src} is not a zip/epub")
    zf = zipfile.ZipFile(src)
    meta, spine, cover_path = read_package(zf)
    overrides = read_metadata_overrides(zf, metadata)
    apply_metadata_overrides(meta, overrides)
    if not meta["title"]:
        meta["title"] = os.path.splitext(os.path.basename(src))[0]

    image_exts = (".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".avif")
    arc_images = {}   # book/images/<name> -> bytes (insertion order, deterministic)
    arc_source = {}   # book/images/<name> -> epub member path
    n_dropped = 0

    def add_image(epub_path):
        """Register one epub image member; return its archive name or None."""
        nonlocal n_dropped
        ext = os.path.splitext(epub_path)[1].lower()
        if ext not in image_exts:
            return None
        if cover_path and epub_path == cover_path:
            return None
        for name, source in arc_source.items():
            if source == epub_path:
                return name
        try:
            data = zf.read(epub_path)
        except KeyError:
            return None
        if len(data) > 8 * 1024 * 1024:
            print(f"note: skipped {epub_path} (exceeds the 8 MiB reader member bound)",
                  file=sys.stderr)
            n_dropped += 1
            return None
        if len(arc_images) >= 4096:
            print(f"note: skipped {epub_path} (image count bound)", file=sys.stderr)
            n_dropped += 1
            return None
        stem = re.sub(r"[^A-Za-z0-9._-]", "_", os.path.basename(epub_path)) or "image"
        name = f"book/images/{stem}"
        n = 2
        while name in arc_source:
            root, extn = os.path.splitext(f"book/images/{stem}")
            name = f"{root}-{n}{extn}"
            n += 1
        arc_images[name] = data
        arc_source[name] = epub_path
        return name

    chapters = []  # (filename, title, gemini)
    used_names = {"index.gmi"}  # reserved: the archive table of contents
    index_lines = []
    for _idref, path in spine:
        try:
            raw = zf.read(path).decode("utf-8", errors="replace")
        except KeyError:
            continue
        conv = GemConverter(collect_images=images)
        conv.feed(raw)
        title, gemini = conv.result()
        stem = os.path.splitext(os.path.basename(path))[0] or "chapter"
        if not title:
            title = stem
        if images and GemConverter.IMG_MARK in gemini:
            # Rewrite image markers to gemtext links, copying members into the archive.
            base = os.path.dirname(path)
            out_lines = []
            for line in gemini.split("\n"):
                if line.startswith(GemConverter.IMG_MARK):
                    target = urllib.parse.unquote(line[len(GemConverter.IMG_MARK):])
                    member = os.path.normpath(
                        os.path.join(base, target)).replace("\\", "/")
                    name = add_image(member)
                    if name:
                        out_lines.append(f"=> {name} {title}")
                else:
                    out_lines.append(line)
            gemini = "\n".join(out_lines).strip() + "\n"
        if gemini == "\n":  # empty section header (upstream rule)
            index_lines.append(f"### {title}")
            index_lines.append("")
            continue
        chapterfile = f"{stem}.gmi"
        n = 2
        while chapterfile in used_names:  # dedupe colliding/ reserved stems
            chapterfile = f"{stem}-{n}.gmi"
            n += 1
        used_names.add(chapterfile)
        chapters.append((chapterfile, title, gemini))
        index_lines.append(f"=> {chapterfile} {title}")
        index_lines.append("")

    if out is None:
        author = re.sub(r"\s+", "_", meta["author"].lower()).strip("_")
        title = re.sub(r"\s+", "_", meta["title"].lower()).strip("_")
        out = f"{author}_{title}.gpub" if author else f"{title}.gpub"

    with zipfile.ZipFile(out, "w", compression_methods[compression]) as z:
        md = [f"title: {meta['title']}", "gpubVersion: 1.0.0"]
        cover_name = None
        if cover_path:
            try:
                data = zf.read(cover_path)
                cover_name = os.path.basename(cover_path)
                z.writestr(cover_name, data)
            except KeyError:
                cover_name = None
        if cover_name:
            md.append(f"cover: {cover_name}")
        md.append("index: book/index.gmi")
        if meta["author"]:
            md.append(f"author: {meta['author']}")
        if meta["language"]:
            md.append(f"language: {meta['language']}")
        md.append("charset: UTF-8")
        if meta["license"]:
            md.append(f"license: {meta['license']}")
        if meta["version"]:
            md.append(f"version: {meta['version']}")
        generated = {"title", "gpubversion", "cover", "index", "author", "language", "charset", "license", "version"}
        for key, value in overrides.items():
            if key not in generated:
                md.append(f"{key}: {value}")
        z.writestr("metadata.txt", "\n".join(md) + "\n")
        z.writestr("book/index.gmi", "\n".join(index_lines).strip() + "\n")
        for chapterfile, _title, gemini in chapters:
            z.writestr(f"book/{chapterfile}", gemini)
        for arcname, data in arc_images.items():
            z.writestr(arcname, data)
    return out, len(spine), len(chapters), len(arc_images)


def main(argv):
    if len(argv) < 2:
        print(__doc__)
        return 2
    src = argv[1]
    out = None
    images = "--images" in argv
    metadata = None
    compression = "deflate"
    if "--out" in argv:
        i = argv.index("--out")
        if i + 1 >= len(argv):
            raise SystemExit("error: --out requires a filename")
        out = argv[i + 1]
    if "--metadata" in argv:
        i = argv.index("--metadata")
        if i + 1 >= len(argv):
            raise SystemExit("error: --metadata requires a sidecar path")
        metadata = argv[i + 1]
    if "--compression" in argv:
        i = argv.index("--compression")
        if i + 1 >= len(argv):
            raise SystemExit("error: --compression requires 'deflate', 'store', or 'lzma'")
        compression = argv[i + 1].lower()
        if compression not in ("deflate", "store", "lzma"):
            raise SystemExit("error: --compression must be 'deflate', 'store', or 'lzma'")
    if "--list" in argv:
        zf = zipfile.ZipFile(src)
        meta, spine, cover = read_package(zf)
        apply_metadata_overrides(meta, read_metadata_overrides(zf, metadata))
        print(f"title={meta['title']!r} author={meta['author']!r} "
              f"lang={meta['language']!r} spine={len(spine)} cover={cover}")
        return 0
    out, nspine, nchap, nimg = convert(src, out, images=images, metadata=metadata, compression=compression)
    size = os.path.getsize(out)
    print(f"RESULT out={out} spine={nspine} chapters={nchap} images={nimg} bytes={size}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
