#!/usr/bin/env python3
"""Regression tests for tools/epub2gpub.py: upstream-mirroring defaults,
opt-in --images mode, and archive-name collision handling."""
import importlib.util
import io
import os
import sys
import tempfile
import unittest
import zipfile

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPEC = importlib.util.spec_from_file_location(
    "epub2gpub", os.path.join(REPO, "tools", "epub2gpub.py"))
E2G = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(E2G)

PNG = bytes([0x89, 0x50, 0x4E, 0x47]) + b"png-bytes"
JPG = bytes([0xFF, 0xD8, 0xFF]) + b"jpg-bytes"


def make_epub(path, spine_docs, cover=False, images=(), metadata_txt=None):
    """Build a minimal epub. spine_docs: [(name, xhtml)] under OEBPS/."""
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("META-INF/container.xml", """<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>""")
        manifest = "".join(
            f'<item id="d{i}" href="{name}" media-type="application/xhtml+xml"/>'
            for i, (name, _) in enumerate(spine_docs))
        spine = "".join(f'<itemref idref="d{i}"/>' for i in range(len(spine_docs)))
        cover_item = ""
        cover_meta = ""
        if cover:
            cover_item = '<item id="coverimg" href="cover.jpg" media-type="image/jpeg" properties="cover-image"/>'
            cover_meta = '<meta name="cover" content="coverimg"/>'
        z.writestr("OEBPS/content.opf", f"""<?xml version="1.0"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="uid" version="3.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title id="title">Test Book</dc:title>
    <dc:creator id="author">A. Writer</dc:creator>
    <dc:language>en</dc:language>
    {cover_meta}
  </metadata>
  <manifest>{manifest}{cover_item}</manifest>
  <spine>{spine}</spine>
</package>""")
        for name, body in spine_docs:
            z.writestr(f"OEBPS/{name}", body)
        if cover:
            z.writestr("OEBPS/cover.jpg", JPG)
        if metadata_txt is not None:
            z.writestr("metadata.txt", metadata_txt)
        for arc, data in images:
            z.writestr(f"OEBPS/{arc}", data)


def doc(title, body):
    return (f'<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml">'
            f"<head><title>{title}</title></head><body>{body}</body></html>")


class ConvertTests(unittest.TestCase):
    def test_metadata_parser_strips_utf8_bom(self):
        self.assertEqual(
            E2G.parse_metadata_text("\ufefftitle: BOM title\nauthor: Writer\n"),
            {"title": "BOM title", "author": "Writer"},
        )

    def test_embedded_metadata_txt_overrides_opf(self):
        with tempfile.TemporaryDirectory() as td:
            src = os.path.join(td, "book.epub")
            out = os.path.join(td, "book.gpub")
            make_epub(src, [("ch.xhtml", doc("OPF title", "<p>Text.</p>"))],
                      metadata_txt="title: Supplied title\nauthor: A. Sidecar\nlanguage: fr\nlicense: CC BY\npublisher: Local Press\n")
            E2G.convert(src, out)
            with zipfile.ZipFile(out) as z:
                metadata = E2G.parse_metadata_text(z.read("metadata.txt").decode("utf-8"))
                self.assertEqual(metadata["title"], "Supplied title")
                self.assertEqual(metadata["author"], "A. Sidecar")
                self.assertEqual(metadata["language"], "fr")
                self.assertEqual(metadata["license"], "CC BY")
                self.assertEqual(metadata["publisher"], "Local Press")
                self.assertEqual(metadata["index"], "book/index.gmi")

    def test_missing_embedded_metadata_uses_opf_and_still_writes_required_file(self):
        with tempfile.TemporaryDirectory() as td:
            src = os.path.join(td, "book.epub")
            out = os.path.join(td, "book.gpub")
            make_epub(src, [("ch.xhtml", doc("OPF title", "<p>Text.</p>"))])
            E2G.convert(src, out)
            with zipfile.ZipFile(out) as z:
                self.assertIn("metadata.txt", z.namelist())
                metadata = E2G.parse_metadata_text(z.read("metadata.txt").decode("utf-8"))
                self.assertEqual(metadata["title"], "Test Book")
                self.assertEqual(metadata["author"], "A. Writer")
                self.assertEqual(metadata["language"], "en")

    def test_store_compression_is_selectable_and_keeps_gempub_members(self):
        with tempfile.TemporaryDirectory() as td:
            src = os.path.join(td, "book.epub")
            out = os.path.join(td, "stored.gpub")
            make_epub(src, [("ch.xhtml", doc("Book", "<p>Portable output.</p>"))])
            E2G.convert(src, out, compression="store")
            with zipfile.ZipFile(out) as z:
                self.assertEqual({item.compress_type for item in z.infolist()}, {zipfile.ZIP_STORED})
                self.assertIn("metadata.txt", z.namelist())
                self.assertIn("book/index.gmi", z.namelist())
                self.assertIn("Portable output.", z.read("book/ch.gmi").decode())

    def test_lzma_zip_compression_is_selectable_and_readable(self):
        with tempfile.TemporaryDirectory() as td:
            src = os.path.join(td, "book.epub")
            out = os.path.join(td, "lzma.gpub")
            make_epub(src, [("ch.xhtml", doc("Book", "<p>LZMA output.</p>"))])
            E2G.convert(src, out, compression="lzma")
            with zipfile.ZipFile(out) as z:
                self.assertEqual({item.compress_type for item in z.infolist()}, {zipfile.ZIP_LZMA})
                self.assertIn("metadata.txt", z.namelist())
                self.assertIn("LZMA output.", z.read("book/ch.gmi").decode())

    def test_invalid_output_compression_is_rejected(self):
        with tempfile.TemporaryDirectory() as td:
            src = os.path.join(td, "book.epub")
            make_epub(src, [("ch.xhtml", doc("Book", "<p>Text.</p>"))])
            with self.assertRaisesRegex(ValueError, "deflate.*store.*lzma"):
                E2G.convert(src, compression="bzip2")

    def test_external_sidecar_overrides_embedded_metadata_txt(self):
        with tempfile.TemporaryDirectory() as td:
            src = os.path.join(td, "book.epub")
            sidecar = os.path.join(td, "metadata.txt")
            out = os.path.join(td, "book.gpub")
            make_epub(src, [("ch.xhtml", doc("OPF title", "<p>Text.</p>"))],
                      metadata_txt="title: Embedded title\nauthor: Embedded author\n")
            with open(sidecar, "w", encoding="utf-8") as f:
                f.write("title: Sidecar title\nauthor: Sidecar author\nsubject: Offline\n")
            E2G.convert(src, out, metadata=sidecar)
            with zipfile.ZipFile(out) as z:
                metadata = E2G.parse_metadata_text(z.read("metadata.txt").decode("utf-8"))
                self.assertEqual(metadata["title"], "Sidecar title")
                self.assertEqual(metadata["author"], "Sidecar author")
                self.assertEqual(metadata["subject"], "Offline")

    def test_default_mode_drops_images_like_upstream(self):
        with tempfile.TemporaryDirectory() as td:
            src = os.path.join(td, "b.epub")
            out = os.path.join(td, "b.gpub")
            make_epub(src, [
                ("ch1.xhtml", doc("One", '<p>Hello world.</p><img src="pix/p1.png"/>')),
            ], images=[("pix/p1.png", PNG)])
            _, nspine, nchap, nimg = E2G.convert(src, out)
            self.assertEqual((nspine, nchap, nimg), (1, 1, 0))
            with zipfile.ZipFile(out) as z:
                names = z.namelist()
                self.assertNotIn("book/images/p1.png", names)
                gemini = z.read("book/ch1.gmi").decode()
                self.assertIn("Hello world.", gemini)
                self.assertNotIn("=>", gemini)

    def test_images_mode_copies_members_and_links_in_position(self):
        with tempfile.TemporaryDirectory() as td:
            src = os.path.join(td, "b.epub")
            out = os.path.join(td, "b.gpub")
            make_epub(src, [
                ("ch1.xhtml", doc("One",
                    '<p>Before.</p><img src="pix/p1.png"/><p>After.</p>')),
            ], cover=True, images=[("pix/p1.png", PNG)])
            _, _, nchap, nimg = E2G.convert(src, out, images=True)
            self.assertEqual(nchap, 1)
            self.assertEqual(nimg, 1)
            with zipfile.ZipFile(out) as z:
                self.assertEqual(z.read("book/images/p1.png"), PNG)
                self.assertEqual(z.read("cover.jpg"), JPG)
                gemini = z.read("book/ch1.gmi").decode()
                lines = [ln for ln in gemini.split("\n") if ln]
                self.assertEqual(lines[0], "Before.")
                self.assertTrue(lines[1].startswith("=> book/images/p1.png"), lines[1])
                self.assertEqual(lines[2], "After.")

    def test_images_mode_makes_photo_books_readable_and_skips_cover(self):
        with tempfile.TemporaryDirectory() as td:
            src = os.path.join(td, "b.epub")
            out = os.path.join(td, "b.gpub")
            make_epub(src, [
                ("cover.xhtml", doc("Cover", '<img src="cover.jpg"/>')),
                ("photos.xhtml", doc("Photos", '<div><img src="p1.png"/></div>'
                                     '<div><img src="p2.png"/></div>')),
            ], cover=True, images=[("p1.png", PNG), ("p2.png", PNG + b"2")])
            _, _, nchap, nimg = E2G.convert(src, out, images=True)
            self.assertEqual(nchap, 1, "cover page skipped; photo page is a chapter")
            self.assertEqual(nimg, 2, "cover not duplicated into book/images")
            with zipfile.ZipFile(out) as z:
                gemini = z.read("book/photos.gmi").decode()
                self.assertIn("=> book/images/p1.png", gemini)
                self.assertIn("=> book/images/p2.png", gemini)

    def test_chapter_named_like_toc_does_not_clobber_book_index(self):
        with tempfile.TemporaryDirectory() as td:
            src = os.path.join(td, "b.epub")
            out = os.path.join(td, "b.gpub")
            make_epub(src, [
                ("index.xhtml", doc("Content", "<p>Real content.</p>")),
                ("sub/index.xhtml", doc("Second", "<p>More content.</p>")),
            ])
            _, _, nchap, _ = E2G.convert(src, out)
            self.assertEqual(nchap, 2)
            with zipfile.ZipFile(out) as z:
                names = z.namelist()
                self.assertEqual(len(names), len(set(names)), "no duplicate members")
                self.assertIn("book/index.gmi", names)
                toc = z.read("book/index.gmi").decode()
                self.assertIn("=> index-2.gmi", toc.replace("sub/", ""))
                self.assertNotIn("Real content.", toc, "chapter must not overwrite the ToC")

    def test_duplicate_stems_across_directories_are_deduped(self):
        with tempfile.TemporaryDirectory() as td:
            src = os.path.join(td, "b.epub")
            out = os.path.join(td, "b.gpub")
            make_epub(src, [
                ("a/page.xhtml", doc("A", "<p>Alpha.</p>")),
                ("b/page.xhtml", doc("B", "<p>Beta.</p>")),
            ])
            _, _, nchap, _ = E2G.convert(src, out)
            self.assertEqual(nchap, 2)
            with zipfile.ZipFile(out) as z:
                names = z.namelist()
                self.assertEqual(len(names), len(set(names)))
                texts = "".join(z.read(n).decode() for n in names if n.endswith(".gmi"))
                self.assertIn("Alpha.", texts)
                self.assertIn("Beta.", texts)


if __name__ == "__main__":
    unittest.main()
