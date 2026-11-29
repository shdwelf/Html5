# WAX wallet file for The Greeran Book: `ypfaw.wam`

**Draft reference label retained: 17 November 2026; acquisition time unverified.** The earlier draft incorrectly compared this label with provider-reported 28 November head times as evidence of a provider clock error. That inference is withdrawn. A draft date is not an authenticated acquisition timestamp. The retained observations below were not freshly refetched in this completion pass.

## Finding and evidence boundary

The user identifies `ypfaw.wam` as their wallet and supplied `ypfaw.wam_transfers.csv` for the book. That attribution is recorded as **user-supplied**, not as a signed ownership proof.

**The best-supported interpretation of these three rows is a RAM sale, a rounded RAM-market fee and a subsequent resource-recovery transfer to `wam` on 9 December 2021.** The public explorer links the rows to **two transactions**, not three. Its decoded actions show a batch affecting five accounts, an **806-byte RAM sale** for `ypfaw.wam`, and use of the account's `owner` permission. This is stronger evidence than the memo alone, but it does **not** establish the human signer, personal approval, theft, lawful entitlement, or the provider's exact 2021 policy.

The book treats this as a small digital artifact with an auditable trail, **not a portfolio valuation, wallet recovery operation or allegation of misconduct**. No wallet was connected, no ownership challenge requested, no secrets collected, and no transaction, staking, claiming or permission-changing operation performed.

## 1. The attachment: small, exact and incomplete

The original is preserved at [`research/wax-ypfaw-wam/ypfaw.wam_transfers.csv`](research/wax-ypfaw-wam/ypfaw.wam_transfers.csv):

- **283 bytes**, SHA-256 `7e6d53caaa4d1411a09e3d630402bb8aec26698bd382758d1118779502f6f824`.
- Five columns: `Datetime`, `Sender`, `Receiver`, `WAX Amount`, `Memo`.
- **Three rows**, all dated 9 December 2021, listed newest first.
- No transaction hashes, block numbers, token contract, chain ID, signatures, opening balance, exporter identity or timezone suffix.

The `.wam` string is a WAX account name in this investigation, not a website, email address, seed phrase or token ticker. The explorer identifies the relevant transfer contract as **`eosio.token`** and the asset symbol as **`WAX`**, with eight decimals. Current WAX documentation uses the market/project label WAXP; this file is not evidence of holdings in an Ethereum token, a bridged asset, or the unrelated WAM gaming token.

### Exact arithmetic, in WAX

| Logical leg | Exported datetime, timezone unspecified | From → to | Amount |
|---|---|---|---:|
| RAM-sale proceeds | `2021-12-09T05:46:46.500` | `eosio.ram` → `ypfaw.wam` | +0.26945119 |
| RAM fee | `2021-12-09T05:46:46.500` | `ypfaw.wam` → `eosio.ramfee` | −0.00134726 |
| Recovery transfer | `2021-12-09T05:46:47.000` | `ypfaw.wam` → `wam` | −0.26810293 |
| **Net change across these rows** | | | **+0.00000100** |

This is logical accounting order, not a claim that the CSV itself establishes the relative ordering of actions sharing a timestamp. Original row order and bytes remain unchanged.

```text
incoming:                         0.26945119 WAX
outgoing: 0.00134726 + 0.26810293 = 0.26945019 WAX
net change:                       0.00000100 WAX = 100 units of 10^-8 WAX
proceeds after fee:                0.26810393 WAX
```

The calculation uses **integer base units**, not binary floating point. A three-row delta does not establish an opening or closing balance. The reason the recovery transfer is 100 base units below gross proceeds minus the fee is not established. A separate provider-state response happens to report the same liquid amount at its stated head; that observation does not prove the balance stayed unchanged throughout the intervening years.

## 2. What the transaction sources add

### RAM sale and resource delegation

[Explorer transaction `0de10023…`](https://waxblock.io/transaction/0de1002311a561322f23403f72b2f79e28c4d428e4788e7bdc231ee1077246d3) reports:

- Full ID: `0de1002311a561322f23403f72b2f79e28c4d428e4788e7bdc231ee1077246d3`.
- Block **155,148,851**, reported irreversible; Raw timestamp **`2021-12-09T05:46:46.500`**.
- Subject action ordinal **6**, `eosio::sellram`, **806 bytes**, authorization **`ypfaw.wam@owner`**.
- Subject action ordinal **7**, `eosio::undelegatebw`: **from `wam`**, receiver `ypfaw.wam`, **1 WAX CPU + 1 WAX NET**, authorization **`wam@active`**.
- A leading `boost.wax::noop` authorized by `managed.wax@active`; five accounts have RAM-sale/resource actions in this batch.

The [account view](https://waxblock.io/account/ypfaw.wam) associates the two sale/fee transfer rows, their exact amounts and memos with this transaction. A system action, its inline token movements and receiver notifications are not extra independent payments to be summed repeatedly.

**Do not add 2 WAX to the CSV outflow.** The resource action names `wam` as the unstaking account and `ypfaw.wam` as the resource receiver. It is not a separate 2-WAX liquid transfer out of `ypfaw.wam` in the supplied file, nor proof that the user's own separately staked funds were taken.

### Transfer to `wam`

[Explorer transaction `10232dd0…`](https://waxblock.io/transaction/10232dd0d3b648558b0936e7ef000dcdfe2d5c1c4760c24b2dbed5ffda5f7299) reports:

- Full ID: `10232dd0d3b648558b0936e7ef000dcdfe2d5c1c4760c24b2dbed5ffda5f7299`.
- Block **155,148,852**, reported irreversible; Raw timestamp **`2021-12-09T05:46:47.000`**.
- Action ordinal **4**, `eosio.token::transfer`, **0.26810293 WAX**, `ypfaw.wam` → `wam`, memo **`recover ram funds`**, authorization **`ypfaw.wam@owner`**.
- Five accounts have recovery transfers in this batch; its leading noop is also authorized by `managed.wax@active`.

This pattern is consistent with **managed-wallet resource reclamation**. It is not by itself proof that the author clicked a transfer button, that an attacker possessed a private key, or that every account ending in `.wam` has identical custody. An action's `owner` authorization is a blockchain permission name, **not the name of a verified human owner**.

### A five-hour display discrepancy

The explorer's account page labels its dates “Dates in UTC,” but its rendered transaction headings show **00:46:46.500 / 00:46:47.000**, while its Raw panes show **05:46:46.500 / 05:46:47.000**, matching the CSV clock strings. The review preserves the discrepancy. It does not silently shift the attachment by Berlin time, assign UTC to its suffix-free values, or use the rendered headings to overwrite Raw values.

Historical findings above are **explorer-observed decoded records**. No transaction signature, Merkle inclusion path, producer finality proof or deployed contract hash was independently verified.

## 3. Source-code check of the fee

The official [`worldwide-asset-exchange/wax-system-contracts`](https://github.com/worldwide-asset-exchange/wax-system-contracts) history was queried with a cutoff before the event. The returned revision is **`5bba8174ed74a5a6c2fbfc8bf350818bbaf0aee9`**, dated **18 November 2021**.

At [lines 149–156 of `delegate_bandwidth.cpp`](https://github.com/worldwide-asset-exchange/wax-system-contracts/blob/5bba8174ed74a5a6c2fbfc8bf350818bbaf0aee9/contracts/eosio.system/src/delegate_bandwidth.cpp#L149-L156), `sellram` sends gross proceeds with memo `sell ram`, then computes:

```cpp
auto fee = ( tokens_out.amount + 199 ) / 200; /// .5% fee (round up)
```

It transfers that fee with memo `sell ram fee`. For **26,945,119** base units, the integer calculation is:

```text
(26,945,119 + 199) / 200, integer division = 134,726
134,726 × 10^-8 WAX = 0.00134726 WAX
```

Thus the supplied fee agrees **exactly** with the rounded-up half-percent rule. It should not be described as a trading commission, a mining reward or an unexplained duplicate debit.

The selected Git tree was not truncated. The full inspected source's Git blob and SHA-256 were checked. The [complete inspected source](research/wax-ypfaw-wam/system-delegate_bandwidth.cpp), an exact **lines 111–159 excerpt** and the complete upstream MIT notice are retained, with their identities in [`system-source-receipt.json`](research/wax-ypfaw-wam/system-source-receipt.json). **Source formula agreement is not proof that this exact revision produced the deployed 2021 WASM.** No downloaded contract source was executed or compiled.

## 4. A separate, read-only account-state observation

An [EOSUSA state response](https://wax.eosusa.io/v2/state/get_account?account=ypfaw.wam) reports the following at **head block 468,771,649**, with provider-reported time **`2026-11-28T13:47:19.500`**:

| Field | Value in the response |
|---|---|
| Creation timestamp | `2020-10-01T05:49:51.500` |
| Core liquid balance | **0.00000100 WAX** |
| RAM used / quota | **4,535 / 4,689 bytes**; 154 bytes difference |
| CPU / NET weights | **0 / 0** |
| `owner` authority | Threshold 1; no direct public keys; weight-1 **`managed.wax@active`** |
| `active` authority | Threshold 2; one weight-1 registered public key plus weight-1 **`managed.wax@cosign`** |

The registered public key is not copied into the book. Possession of its private key was not requested, checked or inferred. This snapshot shows a **managed permission pattern**, not evidence of standalone private-key control by the author. It does not reconstruct the complete 2021 authority graph or identify the person operating the service's permissions.

**Timestamp limits:** the account and chain responses report **28 November 2026**. These provider-supplied head times are retained **as reported**. No authenticated HTTP acquisition timestamp was retained, so the draft reference label cannot establish a provider clock error or a freshness guarantee. These values are not a verified “current balance,” an independently checked clock, or proof that this is the live state when the reader opens the book. The later [chain-info response](https://wax.eosusa.io/v1/chain/get_info) reported chain ID `1064487b3cd1a897ce03ae5b6a865651747e2e152090f99c1d19d44e01aea5a4`, head **468,771,729**, LIB **468,771,633** and earliest available block **468,046,287**. No headers/finality proof were verified; the account snapshot's head is not claimed independently finalized.

### Missing historical data are not a rejected transaction

The same provider's history lookups for [the RAM transaction](https://wax.eosusa.io/v2/history/get_transaction?id=0de1002311a561322f23403f72b2f79e28c4d428e4788e7bdc231ee1077246d3) and [the recovery transaction](https://wax.eosusa.io/v2/history/get_transaction?id=10232dd0d3b648558b0936e7ef000dcdfe2d5c1c4760c24b2dbed5ffda5f7299) returned `executed:false` **without historical action traces**. These responses are not counted as independent confirmation of the old transactions, and are **not** interpreted as failed/rejected on-chain executions. A first EOS Rio history-page retrieval also failed.

The account-state wrapper returned empty `tokens`/`actions` arrays and `total_actions:0`, despite the other explorer's positive history. Those index fields cannot establish that the account never acted or has no NFTs. Node block-store availability and a separate history index's retention are also not interchangeable.

## 5. Beyond the three rows—and what not to attribute

The sampled account page also displays **2022 `atomicassets::logmint` entries**, including a `crptomonkeys` mint naming this account as recipient ([example transaction](https://waxblock.io/transaction/5a53bc7630742357801d812551f156c4bf0d492d1821b07ca54488d7fe7e8c1d)). This is positive evidence that the supplied WAX-transfer file is **not the complete account activity history**.

A historical mint is not proof of a purchase, present NFT ownership, resale proceeds or value. NFT metadata may contain promotional statements, company names, external URLs, donation addresses and other people's handles. These are **not** promoted into the author's biography, attributed as the author's other wallets, opened as wallet instructions, or treated as proof of employment/affiliation. No NFT media, software, offers, airdrops or embedded memo links were activated. No present NFT inventory or valuation was established.

## 6. Official WAX context, without retroactive assumptions

The user supplied `http://wax.io`. The review fetched the same domain [over HTTPS](https://wax.io), which redirected to `https://www.waxp.io/`; the original HTTP scheme was not separately tested. That observed HTTPS redirect is recorded rather than treated as an account lookup. Site counters, yields and promotional claims were not audited or used as wallet evidence.

Current [My Cloud Wallet documentation](https://docs.wax.io/learn/getting-started/mycloudwallet/) describes passkey sign-in, mnemonic recovery and separate legacy migration/claiming paths. The [account-claiming guide](https://docs.wax.io/learn/getting-started/mycloudwallet/claim-account) distinguishes **Owner** from **Active**, and a soft claim retaining multisig from a hard claim changing custody. This helps interpret permissions, **not** prove what the account holder agreed to in 2021 or that a change is necessary/safe now.

A [legacy free-account article](https://legacy.wax.io/blog/how-to-create-a-wax-blockchain-account) was found as a search lead, but its full-page retrieval failed. Discussion-board claims about RAM reclamation and other accounts' similarly named transfers were discovery leads, not proof about this user's consent. A complete, contemporaneous first-party explanation of **this specific batch** was not obtained. No claiming, migration, key change, wallet install or signing is recommended or performed as part of this book entry.

## 7. Reproduce and inspect

- [Source register and bounded query trail](research/wax-ypfaw-wam/source-register.json): acquired sources, failed retrievals, evidence levels and limitations.
- [Provider/explorer observations](research/wax-ypfaw-wam/observations.json): explicitly labeled semantic transcription, not a raw HTTP archive. Unrelated accounts' metadata and public-key values are omitted.
- [Arithmetic receipt](research/wax-ypfaw-wam/audit.json): original rows, integer-unit totals and the rounded-fee comparison.
- [Evidence manifest](research/wax-ypfaw-wam/evidence-manifest.json): reproducible SHA-256/byte inventory of the retained evidence and this report, with the draft reference label and acquisition-time limitation. Integrity hashes are not proof of source authenticity.
- [`tools/audit-wax-wallet.mjs`](../tools/audit-wax-wallet.mjs): original offline parser/audit; hash-gates the attachment before building/checking the arithmetic receipt and evidence manifest. No runtime RPC, wallet library or remote code.

```sh
node tools/audit-wax-wallet.mjs --check
node --test tests/wax-wallet-book.test.mjs tests/greeran-book-intro.test.mjs
node tests/wax-wallet-book-browser.mjs
node --test tests/greeran-book-intro-browser.test.mjs
node tools/build_greeran_book.mjs --check
```

**Validation scope:** run the commands above for the current results. The wallet/evidence/book and introduction checks cover publication and software behavior, not chain authentication. The browser checks include 1440/1024/390/320-pixel layouts, keyboard ledger scrolling, unchanged synthetic draft storage, local CSV hashing, and offline `file:` reading of the inline edition. The arithmetic/evidence check and generated-book drift check also pass. These are publication/software checks, not live chain authentication, provider-clock validation or physical Android/Delta Chat certification.

The canonical book is `greeran-book.html`; its inline edition and `.xdc` artifact are regenerated with `node tools/build_greeran_book.mjs`. The packer now writes an actual deterministic ZIP with `index.html`, `manifest.toml`, the bibliography and the retained wallet evidence/report at their original relative paths, replacing the former non-ZIP NUL-delimited container. The inline HTML is still independently readable offline; its companion evidence links require the repository or extracted XDC. ZIP/content/browser checks are not a physical Android or Delta Chat host certification. The bibliography, chapter navigation, source entries and wallet timeline addendum do not change the separate GIS timeline data or the browser-local draft vault.

### Open questions worth pursuing, read-only

1. Obtain an archival provider's full traces for the two exact transaction IDs, including inline token actions and the historical authority graph, with chain/block identities recorded.
2. Find a dated first-party 2021 RAM/resource-recovery notice; do not substitute a forum complaint or today's migration guide for the policy.
3. If the author wants a full holdings/history chapter, acquire a bounded, paginated WAX/token/NFT inventory at a stated block and explicitly distinguish historical recipients from current owners. Do not infer zero assets from empty index arrays.
4. Ask the author for their recollection of the operation and any non-secret contemporaneous receipt. Label the recollection as such; **no seed, private key, password or signing challenge is needed for this research**.

The account record is useful precisely because it is small enough to audit and incomplete enough to teach restraint: **an exported transfer, a provider's state response, a blockchain permission, and a human memory are four different kinds of evidence.**
