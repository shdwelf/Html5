# Amharic translation route review — 2026-11-17

## Scope and ordering

The requested sequence remains: (1) Sneakers black-box investigation, (2) Amharic source research and translation, (3) EPUB/Gempub/DjVu conversion, then (4) backlog and PR/merge work. The Sneakers conclusion is already documented at `artifacts/black-box-firmware-lead.md`. This review records the source research and execution constraints. A local, unreviewed working translation of front matter pp. 1–10 is now at `deliverables/Aduct_translation_part01_front_matter.md`; it is not the complete translation. No book-format output was generated, and no backlog/PR action was taken out of order.

## Source identification

The local OCR transcript identifies the scanned book as an Amharic Bible dictionary. Its first-page title/organization and the preface on page 3 match the opening pages of the Internet Archive item [Amharic Bible Dictionary](https://archive.org/details/AmharicBibleDictionary). The match is strong at the content/title level; no byte-for-byte comparison of the supplied PDF against Archive's PDF was made. Archive lists an Amharic OCR full-text file, EPUB, source PDF, and PDF-with-text. Its item record labels the work with Public Domain Mark 1.0; that metadata is not an independent legal clearance of the supplied scan or a translation.

The OCR transcript remains `deliverables/Aduct_amharic_ocr.txt` (287 pages, raw/unreviewed OCR). The Archive item may help with source text or comparison, but it does not supply the requested English translation.

## Translation options assessed

| Candidate | Finding | Status for this task |
| --- | --- | --- |
| Google Cloud Translation NMT | Google's Cloud Translation API supports language-pair translation; its language list includes Amharic (`am`). Cloud API use requires a configured project, enabled service, authentication, and billing. The connected Google Docs/Drive tools do not expose a Translation API operation. | Technically plausible with an authorized Cloud project/credential path; not connected/configured here. No request was made and no cost incurred. |
| Azure Translator | Microsoft's Translator documentation lists Amharic (`am`) for cloud text translation and document translation. The service requires an authorized Translator resource. | Technically plausible if the owner supplies a secure, authorized resource connection; none is configured here. No request was made. |
| `fenetii/nllb-amharic-english-finetuned` | Amharic→English fine-tune based on NLLB; card describes Bible, news, legal, and history training. No hosted inference provider is listed; weights are hosted outside the permitted download hosts for this workspace. | Not downloaded or run. Candidate's model/data terms and full-book quality need review before use. |
| `Bekafi/amnmt-en-am-base` | Bidirectional Amharic/English model card reports about 120 MB weights, but the listed weight license is CC-BY-NC-4.0 and there is no inference provider. | Not downloaded or run; noncommercial terms and availability make it unsuitable as an unapproved default. |
| `Meri-03/A2E` | Amharic→English code and a reported checkpoint, but GitHub returned only a Git LFS pointer for an 827,250,877-byte checkpoint; no repository license was detected. | Not fetched or run; neither the checkpoint nor its terms are verified. |
| `Etsubdink-Zebre/amharic-nmt` | Repository includes an approximately 67 MB `bahdanau.pt`, but README specifies **English→Amharic**, the wrong direction. No repository license was detected. Its README warns about rare/technical terms and very long sentences. | Not used. Checkpoint is directionally inapplicable and license status is unclear. |
| `AfriNLP/AfriNLLB` | GitHub repository has code/submodule pointers; no release assets or model weights were found in the inspected tree. | Not runnable from the permitted sources as checked. |
| Archive dictionaries | Archive records include OCR and dictionary entries. The 1972 ERIC dictionary and other lexicons can clarify terms, but they are not sentence-level translation systems. | Reference material only. |

Official service references: [Google Cloud Translation API overview](https://docs.cloud.google.com/translate/docs/api-overview), [Google supported languages](https://docs.cloud.google.com/translate/docs/languages), [Microsoft Translator language support](https://learn.microsoft.com/en-us/azure/ai-services/translator/language-support). These establish potential services, not availability of credentials, approval to incur cost, or a quality guarantee for this theological dictionary.

## Named search/archive channels

- **Archive.org:** exact title/opening-text match described above; its public OCR and EPUB are Amharic, not an English translation.
- **GitHub:** checked model/code candidates above; none is a ready, clearly licensed Amharic→English runtime available from the permitted download hosts.
- **searx.space / SearXNG:** useful as metasearch discovery infrastructure, not a translation model/provider. The instance directory itself is not evidence of a successful translation search.
- **baresearch.org and libresearch.space:** targeted web-index queries produced no usable Amharic→English model/API result in this review.
- **utilibre.org:** search results identify a short-text “TransLite” tool that forwards text to selected providers and advertises a 2,000-character cap. That is not a suitable unattended route for the full OCR book; no book text was submitted.
- **DuckDuckGo:** its help material describes a Microsoft-backed translation feature. No authenticated, documented bulk route was connected here, and no source text was submitted to it.
- **“searnxg” (as typed):** exact search surfaced a GitHub project named SearNXG, described as a web metasearch UI/API. It is not an Amharic translation engine.
- **“gemenii finger” (as typed):** exact search did not identify a translation service/model. Results were ambiguous and included Ethiopian Sign Language finger-spelling work, which is not Amharic→English text translation.
- **Archie, Gopher, NZB, and Usenet:** targeted discovery queries did not identify an authorized, verifiable translation runtime or an exact matching English edition. No FTP/Gopher/NNTP client was used, and no binaries or book copies were acquired from these sources.

These are bounded discovery results, not claims that every engine was queried directly or that those services are universally unavailable.

## Current blocker and next step

A practical service path exists in principle (Google Cloud Translation NMT or Azure Translator), but neither has a connected translation operation or owner-authorized credentials in this workspace. Their use may incur fees. The current Google Docs and Drive connectors expose document and file operations but no translation operation. The only proposed hosted NLLB endpoint is outside the workspace's outbound-host allowlist, so it cannot be called from this environment. A local runtime check also found no `argos-translate`, LibreTranslate, Ollama, CTranslate2, Transformers, Torch, SentencePiece, or Argos Translate installation/model cache.

The OCR contains material from a published religious reference book; before transmitting it to a third-party service, confirm rights/authorization and the intended provider. Do not paste API keys or tokens in chat. A local working translation of pp. 1–10 has now been drafted at `deliverables/Aduct_translation_part01_front_matter.md`, using the OCR and marking uncertain readings; it is incomplete and has not had competent human review. No third-party translation request has been sent. Continue in bounded chunks with page and entry boundaries retained, and arrange review by a competent Amharic/English reader before publication. Once translation is complete, produce the requested EPUB and Gempub and obtain a DjVu encoder. Backlog/PR steps remain later in the requested order. No ebook output has been generated.
