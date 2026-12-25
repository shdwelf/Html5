# WikiInAJar 0.8 — original embedded documents (investigation, 2026-12-18)

**Scope.** Static inspection of the pristine abandonware binary
`WikiInAJar-0.8-20081128-bin.zip` (123,402 bytes, sha256
`4db47b0f712f50a7416ed1f0c65c06229d6820855cc18825e0ad3f9bd8a5bd47`,
retrieved from the owner's Drive). Nothing was executed; the ZIP and the
nested application JAR were only unpacked and read.

## What the release embeds

The 2008-11-28 release (`wiki.in.a.jar/` folder + `wiki.in.a.jar` classes)
ships its **factory-default documents** as plain files under
`public/docs/` — Wiki in a Jar stores all content as plain text by design
("you will be able to read and modify your wiki pages … when Web 2.0 is only
a distant memory", *Wiki Help*). Nine original documents were embedded; all
nine are now extracted verbatim to
[`tools/wikiinajar/original-0.8-docs/`](../tools/wikiinajar/original-0.8-docs/)
with per-file sha256 in `MANIFEST.json`:

| Document | Bytes | Role |
| --- | ---: | --- |
| `wiki/Main Page.wiki` | 588 | factory landing page |
| `wiki/Wiki Help.wiki` | 3,988 | the user manual (events, vCards, tags, history, search) |
| `wiki/Wiki Formatting Demo.wiki` | 2,530 | syntax reference (headings, lists, todos, tables, nowiki) |
| `wiki/Tag Trees.wiki` | 3,719 | "best new feature" of 0.8 — hierarchical tag queries |
| `wiki/About Wiki in a Jar.wiki` | 1,335 | version (0.8 20081128), license, disclaimer |
| `wiki/How to upgrade Wiki in a jar.wiki` | 962 | upgrade = copy `public/docs` across installs |
| `wiki/Private Idea.wiki` | 44 | tag-tree demo seed (`private idea`) |
| `wiki/Work Related Idea.wiki` | 44 | tag-tree demo seed (`work idea`) |
| `vcard/Firstname Lastname.vcf` | 501 | vCard demo contact |

These nine were **not** present in the restored corpus
(`tools/wikiinajar/public/docs/wiki/` carries only repository pages). They
are upstream GPL content and can be dropped into any Wiki in a Jar
`public/docs/` directory — original 0.8 or the repo's patched build — per
the upgrade instructions.

## The calendar mechanism (the "days of December" feature)

`Wiki Help.wiki` documents the event system:

> *… turn a wiki page into an event: all you need to do is add the date of
> the format `yyyy-mm-dd` somewhere in the title … The wiki article is then
> recognized as event (a calendar for that month is shown in the top right
> corner for that article).*

So "adding a day" to this wiki = creating a page whose **title** contains a
`yyyy-mm-dd` date (e.g. `2026-12-16 Journal`). The calendar view
(`public/views/calendar/month.xml` + `skins/default/calendar/calendar.xsl`)
renders a month grid, links days that have events (`@eventlink`), and splits
the event list into Past / Today / Upcoming. Birthdays arrive via vCards
(`@isbirthday`). There is no per-day automation upstream: every day that
should appear in December needs its own date-titled page.

## Third-party software

Per `About Wiki in a Jar.wiki` and the class tree:

- **Wiki in a Jar 0.8 itself** — GNU GPL (≥ v2), author "rgse"
  (sourceforge.net/projects/wikiinajar; packages `net.sf.wikiinajar`,
  `org.rgse.wikiinajar`). The nested `wiki.in.a.jar` (98,464 bytes) is 87
  entries of pure classes plus its manifest — **no additional documents are
  embedded in the bytecode**; all content lives in the outer zip's
  `public/docs/`.
- **NanoHTTPD** — the embedded HTTP server, modified BSD license
  (elonen.iki.fi/code/nanohttpd). This is the only third-party component
  named by upstream.

The repo's `tools/wikiinajar/src/` patches (image/DjVu/SVG controllers,
`org.rgse.wikiinajar.*`) build against this pristine zip via
`build-image-support.sh`; `docs/wikiinajar-image-support.md` records the
reassembly under Temurin JDK 21.

## Note on the "only the 16th was added" report

No script in this repository generates per-day December wiki pages, and no
December-dated `.wiki` pages exist in the restored corpus (the only
December-dated docs are repository reports). If a local script seeded
journal pages into a running wiki, the upstream rule above is the fix:
each missing December day needs its own `2026-12-DD`-titled page. Awaiting
word on which script/output this refers to before changing anything.
