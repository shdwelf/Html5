# Business-structure drafts — banking addendum

**DRAFT ONLY. The full formation/business document pack is not complete.** These are blank planning materials, not executed instruments, legal/tax advice, filed forms, accepted elections/exemptions or bank approvals. Jurisdiction-specific counsel, CPA and other required specialist sign-offs remain outstanding.

## Banking decision now in effect

The explicit `ach-all` selection supersedes the earlier direct-CHIPS restriction for **all five proposed entities**, including both separate nonprofits. Verify the actual account product's ability to receive the intended ACH credits through FedACH or EPN; a documented authorized indirect path is acceptable in principle. Neither direct CHIPS nor direct EPN participation nor ownership of The Clearing House is required.

This relaxes only the payment-rail restriction. Exact bank legal entity/branch, booking jurisdiction, licence, product eligibility, legal account holder, KYC, fees, signatory authority and intended-sender acceptance still require evidence. **Zero accounts are qualified under the revised policy.** No Cayman account offering is promised.

Personal retirement-payment questions are separate from entity banking. The CalPERS worksheet is a generic, blank personal-use template; it includes no actual customer's account, rejection evidence or verified cause.

## Available now

- [ACH entity-banking checklist and draft inquiry](documents/04-ach-banking-checklist.md)
- [CalPERS direct-deposit verification worksheet and draft messages](documents/05-calpers-direct-deposit-worksheet.md)
- [Printable offline banking addendum](banking-addendum.html) — open in a browser and use Print / Save as PDF; no scripts, forms, trackers or remote assets.
- [Banking addendum ZIP](banking-addendum.zip) — the two individual Markdown documents, a bundle README, policy, selected public-source notes, printable HTML and SHA-256 checksums. **This is not the full formation-pack ZIP.**
- [Machine-readable banking policy](banking-policy.json)
- [Selected banking source notes](banking-sources.json) and [delivery manifest](banking-delivery-manifest.json)
- [Broader source-note register](sources.json) — bounded notes from earlier research, not a current-law legal opinion or complete pack. Older non-banking entries have not been re-audited by this banking update.

The source subset contains six successfully read official public sources and one failed directory-access attempt. Review scopes and missing independent retrieval timestamps are explicit. The failed directory request proves nothing about any bank's ACH eligibility. No bank-specific routing lookup or live payment test is claimed.

## Remaining full-pack work

The separate Cayman formation/KYC/business-plan/intercompany drafts; US corporation articles/bylaws/organization/section 351 and S-election planning; Hosting LLC formation and hosting policies; separate section 501(c)(6) and section 501(c)(7) formation/governance/exemption materials; convention briefs/follow-up; costs and sequencing still need drafting and professional review. This addendum does not close those tasks or the independent hardware/release/manufacturing gates.

The structural assumptions remain: state undecided; an assumed eligible US individual owns the proposed Cayman company and US corporation as siblings, not a Cayman-owned S corporation; the US corporation owns Hosting LLC; the two nonprofits have members/directors and no owners. Actual facts and eligibility are not certified.

## Private completion and reproduction

Keep names, addresses, account numbers, SSNs, benefit IDs, KYC files, signatures and bank correspondence out of this repository and public/offline app bundles. Complete working copies privately, use consistent legal identities and ISO 8601 dates, and send nothing until the appropriate real person approves it. The draft messages have **not** been sent.

From the repository root, using the existing locked Node dependencies:

```sh
node tools/business-pack/build-banking-addendum.mjs
node tools/business-pack/build-banking-addendum.mjs --check
node --test tests/business-banking-policy.test.mjs
```

The offline build uses explicit inputs, escapes document text, creates a deterministic ZIP, and records hashes. It performs no network requests, account/routing validation, filing, banking operation or connected-app write. Local tests validate the draft's integrity, not legal compliance, bank approval or successful pension payment.
