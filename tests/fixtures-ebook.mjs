import { zipSync } from 'fflate';
const utf8=s=>new TextEncoder().encode(s);
export function epubFixture({encrypted=false,unsafe=false}={}){return zipSync({mimetype:utf8('application/epub+zip'),'META-INF/container.xml':utf8('<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'),'OPS/book.opf':utf8('<package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Synthetic book</dc:title></metadata><manifest><item id="one" href="one.xhtml" media-type="application/xhtml+xml"/><item id="two" href="two.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="two"/><itemref idref="one"/></spine></package>'),'OPS/one.xhtml':utf8('<html><head><title>Not body text</title></head><body><p>FIRST CHAPTER</p><p>Local synthetic words.</p></body></html>'),'OPS/two.xhtml':utf8('<html><body><p>SECOND CHAPTER</p><script>window.__ebookScript=1</script><img src="https://example.invalid/never-request.png"/><p>Text &amp; nothing active.</p></body></html>'),...(encrypted?{'META-INF/encryption.xml':utf8('<encryption><EncryptedData/></encryption>')}:{}),...(unsafe?{'../escape.txt':utf8('escape')}:{} )},{level:6});}
export const FB2_FIXTURE=utf8('<?xml version="1.0"?><FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0"><description><title-info><book-title>Local FB2 fixture</book-title></title-info></description><body><section><title><p>A local heading</p></title><p>A synthetic paragraph.</p></section></body><binary>OMITTED BASE64</binary></FictionBook>');
export const HTML_FIXTURE=utf8('<!doctype html><html><head><style>HIDDEN CSS</style></head><body><h1>LOCAL CHAPTER</h1><p>A paragraph &amp; more text.</p><script>window.__ebookScript=1</script><img src="https://example.invalid/never-request.png" onerror="window.__ebookScript=1"></body></html>');
/** ORIGINAL deterministic vector PDF; no acquired book or external image assets. */
export function pdfFixture() {
  const stream = 'q 0.1 0.3 0.7 rg 50 400 200 180 re f Q\nBT /F1 24 Tf 50 720 Td (LOCAL PDF FIXTURE) Tj ET\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R /OpenAction << /S /JavaScript /JS (globalThis.__ebookScript=1) >> >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
  ];
  let text = '%PDF-1.4\n', offsets = [0];
  for (const [index, object] of objects.entries()) { offsets.push(text.length); text += `${index + 1} 0 obj\n${object}\nendobj\n`; }
  const xref = text.length;
  text += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + offsets.slice(1).map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('');
  text += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return utf8(text);
}
export const DOCX_FIXTURE = () => zipSync({'[Content_Types].xml':utf8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>'),'word/document.xml':utf8('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>ORIGINAL DOCX body.</w:t></w:r></w:p><w:p><w:r><w:t>Second paragraph.</w:t></w:r></w:p></w:body></w:document>')});
export const ODT_FIXTURE = ({ encrypted = false } = {}) => zipSync({mimetype:utf8('application/vnd.oasis.opendocument.text'),'content.xml':utf8('<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"><office:body><office:text><text:h>ORIGINAL ODT</text:h><text:p>Plain body text.</text:p></office:text></office:body></office:document-content>'),...(encrypted?{'META-INF/manifest.xml':utf8('<manifest><encryption-data/></manifest>')}:{})});
export const RTF_FIXTURE = utf8('{\\rtf1\\ansi\\ansicpg1252 ORIGINAL RTF text.\\par Unicode \\u26149? and \\u-10179?\\u-8704?.{\\pict HIDDEN PICTURE}{\\object HIDDEN OBJECT}}');
export function palmFixture({ mobi = false, encryption = false, version = 6, compression = 1 } = {}) {
  const text = utf8(mobi ? '<p>ORIGINAL MOBI text.</p>' : 'ORIGINAL PalmDOC text.');
  const header = new Uint8Array(mobi ? 148 : 16), h = new DataView(header.buffer);
  h.setUint16(0, compression); h.setUint32(4, text.length); h.setUint16(8, 1); h.setUint16(10, 4096); h.setUint16(12, encryption ? 1 : 0);
  if (mobi) { header.set(utf8('MOBI'), 16); h.setUint32(20, 132); h.setUint32(28, 65001); h.setUint32(36, version); }
  const record = compression === 2 ? new Uint8Array([...text].flatMap(byte => byte >= 0x80 || byte <= 8 ? [1, byte] : [byte])) : text;
  const result = new Uint8Array(94 + header.length + record.length), view = new DataView(result.buffer);
  result.set(utf8('ORIGINAL Palm fixture')); result.set(utf8(mobi ? 'BOOKMOBI' : 'TEXtREAd'), 60); view.setUint16(76, 2); view.setUint32(78, 94); view.setUint32(86, 94 + header.length); result.set(header, 94); result.set(record, 94 + header.length);
  return result;
}
