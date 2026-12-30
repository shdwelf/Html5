/**
 * gemtext.mjs — Convert Wikitext and Markdown into strictly conforming Gemtext (text/gemini).
 *
 * Implements the Gemini specification §5 (Gemtext format):
 *   - Plain text lines
 *   - Link lines: => [URL] [optional label]
 *   - Headings: #, ##, ###
 *   - Unordered list items: *
 *   - Blockquotes: >
 *   - Preformatted toggle fences: ```[alt text]
 *
 * Adheres to Gemtext's design principle of stripping inline styling (bold, italic, HTML)
 * to guarantee reader autonomy and line-oriented simplicity.
 */

/**
 * Converts wikitext (Wiki in a Jar dialect) into text/gemini.
 * @param {string} wikitext
 * @returns {string} gemtext
 */
export function wikitextToGemtext(wikitext) {
  if (!wikitext) return "";
  const lines = wikitext.split(/\r?\n/);
  const out = [];
  let inPre = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Preformatted block toggle: {{{ ... }}}
    if (line.trim().startsWith("{{{")) {
      inPre = true;
      const alt = line.trim().slice(3).trim();
      out.push("```" + alt);
      continue;
    }
    if (inPre) {
      if (line.trim().endsWith("}}}")) {
        inPre = false;
        out.push("```");
        continue;
      }
      out.push(line);
      continue;
    }

    // Horizontal rule
    if (/^----+\s*$/.test(line)) {
      out.push("---");
      continue;
    }

    // Headings: = H1 =, == H2 ==, === H3 ===
    const h3 = line.match(/^===\s*(.+?)\s*===$/);
    if (h3) {
      out.push("### " + stripInlineMarkup(h3[1]));
      continue;
    }
    const h2 = line.match(/^==\s*(.+?)\s*==$/);
    if (h2) {
      out.push("## " + stripInlineMarkup(h2[1]));
      continue;
    }
    const h1 = line.match(/^=\s*(.+?)\s*=$/);
    if (h1) {
      out.push("# " + stripInlineMarkup(h1[1]));
      continue;
    }

    // Unordered list items: * item
    if (/^\*\s+/.test(line)) {
      const itemText = line.replace(/^\*\s+/, "");
      out.push("* " + convertInlineLinksToText(stripInlineMarkup(itemText)));
      continue;
    }

    // Blockquote
    if (/^>\s+/.test(line)) {
      out.push("> " + convertInlineLinksToText(stripInlineMarkup(line.slice(1).trim())));
      continue;
    }

    // Standalone image or djvu link
    const mediaMatch = line.trim().match(/^\[\[(img|image|djvu):([^\|\]]+)(?:\|([^\]]+))?\]\]$/i);
    if (mediaMatch) {
      const type = mediaMatch[1].toLowerCase();
      const file = mediaMatch[2].trim();
      const caption = mediaMatch[3] ? mediaMatch[3].trim() : file;
      const prefix = type === "djvu" ? "[DjVu Document]" : "[Image]";
      out.push(`=> /media/${encodeURI(file)} ${prefix} ${caption}`);
      continue;
    }

    // Standalone wiki link on its own line: [[Page]] or [[Page|Label]] or [[wiki:Page|Label]]
    const soloWikiLink = line.trim().match(/^\[\[(?:wiki:)?([^\|\]]+)(?:\|([^\]]+))?\]\]$/i);
    if (soloWikiLink) {
      const target = soloWikiLink[1].trim();
      const label = soloWikiLink[2] ? soloWikiLink[2].trim() : target;
      const url = target.startsWith("http://") || target.startsWith("https://") || target.startsWith("gemini://")
        ? target
        : `/${encodeURI(target.replace(/\s+/g, "_"))}.gmi`;
      out.push(`=> ${url} ${label}`);
      continue;
    }

    // Extract inline links that should be exposed as link lines below paragraph
    const extractedLinks = [];
    let processed = line.replace(/\[\[(?:(img|image|djvu|wiki):)?([^\|\]]+)(?:\|([^\]]+))?\]\]/gi, (match, ns, target, label) => {
      const t = target.trim();
      const l = label ? label.trim() : t;
      const namespace = (ns || "wiki").toLowerCase();
      if (namespace === "img" || namespace === "image") {
        extractedLinks.push({ url: `/media/${encodeURI(t)}`, label: `[Image] ${l}` });
        return `[Image: ${l}]`;
      }
      if (namespace === "djvu") {
        extractedLinks.push({ url: `/media/${encodeURI(t)}`, label: `[DjVu] ${l}` });
        return `[DjVu: ${l}]`;
      }
      const url = t.startsWith("http://") || t.startsWith("https://") || t.startsWith("gemini://")
        ? t
        : `/${encodeURI(t.replace(/\s+/g, "_"))}.gmi`;
      extractedLinks.push({ url, label: l });
      return l;
    });

    processed = stripInlineMarkup(processed);
    out.push(processed);

    for (const link of extractedLinks) {
      out.push(`=> ${link.url} ${link.label}`);
    }
  }

  return out.join("\n");
}

/**
 * Converts standard Markdown into text/gemini.
 * @param {string} markdown
 * @returns {string} gemtext
 */
export function markdownToGemtext(markdown) {
  if (!markdown) return "";
  const lines = markdown.split(/\r?\n/);
  const out = [];
  let inCode = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Code block fences
    if (line.trim().startsWith("```")) {
      inCode = !inCode;
      out.push(line.trim());
      continue;
    }
    if (inCode) {
      out.push(line);
      continue;
    }

    // Headings
    const h = line.match(/^(#{1,3})\s+(.+)$/);
    if (h) {
      out.push(`${h[1]} ${stripInlineMarkup(h[2])}`);
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(line)) {
      const text = line.replace(/^[-*+]\s+/, "");
      out.push("* " + convertMarkdownLinksToText(stripInlineMarkup(text)));
      continue;
    }

    // Blockquote
    if (/^>\s*/.test(line)) {
      out.push("> " + convertMarkdownLinksToText(stripInlineMarkup(line.replace(/^>\s*/, ""))));
      continue;
    }

    // Standalone Markdown link: [Label](url)
    const soloLink = line.trim().match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (soloLink) {
      out.push(`=> ${soloLink[2]} ${soloLink[1]}`);
      continue;
    }

    // Paragraph text with extracted links
    const extractedLinks = [];
    let processed = line.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, label, url) => {
      let geminiUrl = url;
      if (url.endsWith(".md")) {
        geminiUrl = "/" + url.slice(0, -3) + ".gmi";
      }
      extractedLinks.push({ url: geminiUrl, label });
      return label;
    });

    processed = stripInlineMarkup(processed);
    out.push(processed);

    for (const link of extractedLinks) {
      out.push(`=> ${link.url} ${link.label}`);
    }
  }

  return out.join("\n");
}

/**
 * Strips bold, italic, code spans and HTML tags from inline text.
 */
function stripInlineMarkup(text) {
  return text
    .replace(/'''(.+?)'''/g, "$1")       // wikitext bold
    .replace(/''(.+?)''/g, "$1")         // wikitext italic
    .replace(/\*\*(.+?)\*\*/g, "$1")     // markdown bold
    .replace(/__(.+?)__/g, "$1")         // markdown bold
    .replace(/\*(.+?)\*/g, "$1")         // markdown italic
    .replace(/_([^_]+)_/g, "$1")         // markdown italic
    .replace(/`([^`]+)`/g, "$1")         // markdown inline code
    .replace(/<[^>]+>/g, "");            // inline HTML
}

function convertInlineLinksToText(text) {
  return text.replace(/\[\[(?:[^\|\]]+)?(?:\|([^\]]+))?\]\]/g, (m, l) => l || m);
}

function convertMarkdownLinksToText(text) {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
}
