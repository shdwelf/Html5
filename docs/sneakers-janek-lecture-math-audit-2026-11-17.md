# Janek's lecture jargon in *Sneakers*: mathematical audit

**Date:** 2026-11-17  
**Question:** What real mathematics, if any, is behind “cyclotomic field,” “Arden map,” “homomorphisms,” and “Gaussian proportions” in Janek's lecture?

## Source and scope

The exact passage is present in a GitHub-hosted screenplay transcript, scene 23: “...and hence contained in a single cyclotomic field. Using the Arden map, we might introduce homomorphisms for the principal orders within each of these fields...” Janek later calls the result “a breakthrough of gaussian proportions.” ([Screenplay transcript](https://github.com/usc-sail/mica-scriptsonscreen-scripts/blob/b67da7c3456efb8f241796aff337f5e332af4d5c/scripts/0105435/script.txt))

This is fictional lecture dialogue, not a published mathematical construction. Its terms are a mix: cyclotomic fields and principal orders are real; Arden's lemma is real but belongs to formal-language theory; the Artin map is a real number-theory map and a possible name-confusion, but the transcript does not prove that “Arden” was meant to say “Artin.” None of this is evidence of a hidden algorithm in `SNEAKERS.EXE` or the press-kit display data.

## Term-by-term

### Number Field Sieve (real)

The Number Field Sieve (NFS) is a real, asymptotically fast family of algorithms for integer factorization (and related discrete-log variants). Its core idea uses two maps from a polynomial ring into different arithmetic settings.

For a composite integer `N`, choose an irreducible polynomial `f(x)` and an integer `m` such that `f(m) ≡ 0 (mod N)`. Let `α` be a root of `f` and `K = Q(α)`. For `g(x) ∈ Z[x]`, the two evaluation maps are:

```text
φ_r(g) = g(m) mod N          into Z/NZ
φ_a(g) = g(α)                into Z[α] ⊆ K
```

Both are ring homomorphisms. For linear polynomials `a + bx`, the corresponding ordinary integer and algebraic norms can be tested for smoothness. A dependency among collected relations can yield two squares congruent modulo `N`; a gcd with `N` may then reveal a factor. This is the standard NFS relation-and-square-root outline described, for example, in the original Lenstra–Lenstra–Manasse–Pollard paper and in an expository thesis. ([Lenstra et al., *The Number Field Sieve*](https://wstein.org/129/references/Lenstra-Lenstra-Manasse-Pollard-The%20number%20field%20sieve.pdf); [Steven Byrnes, *The Number Field Sieve*](https://www.sjbyrnes.com/math129-finalpaper.pdf)) NFS is not a generic decryptor and does not turn unrelated screen bytes into English.

### Cyclotomic field (real, but not a cipher)

A cyclotomic field is `Q(ζ_n)`, where `ζ_n` is a primitive `n`th root of unity. Its degree is Euler's totient `φ(n)`, and its ring of integers is `Z[ζ_n]`. For example, `Q(ζ_4) = Q(i)` and `Z[ζ_4] = Z[i]`, the Gaussian integers. The Kronecker–Weber theorem says every finite abelian extension of `Q` lies in a cyclotomic field; that does not apply to arbitrary number fields. NFS usually constructs a number field from a selected polynomial and does not require that field to be cyclotomic. ([Nunn, cyclotomic fields and Artin map](https://people.math.wisc.edu/~cnunn/artinmap.pdf); [Byrnes, NFS overview](https://www.sjbyrnes.com/math129-finalpaper.pdf)) Merely naming a cyclotomic field supplies neither a ciphertext encoding nor a secret key.

There are genuine homomorphisms associated with this setting. The Galois automorphisms satisfy `σ_k(ζ_n)=ζ_n^k` for `gcd(k,n)=1`; these are automorphisms, not decryption by themselves. If Janek is referring to finitely many cyclotomic fields, their compositum can be placed in `Q(ζ_lcm(n_1,…,n_r))`; that explains one mathematically sensible reading of “a single cyclotomic field,” but says nothing yet about factoring or decrypting.

### “Arden map” versus Arden's lemma and the Artin map

**Arden's lemma** is a real result in formal-language theory/automata. For a language equation such as `X = A X ∪ B`, it gives the least solution `A*B`; with the usual condition that `A` excludes the empty string, that solution is unique. This is about regular languages and regular-expression construction, not a map between number fields and not an NFS step. ([Jeff Erickson, *Models of Computation*, §2.2](https://jeffe.cs.illinois.edu/teaching/algorithms/models/02-regular.pdf))

The **Artin map** is a genuine map in class field theory: for an abelian extension it sends suitable fractional ideals (prime to the discriminant/conductor) to Galois automorphisms, by extending the Frobenius-at-primes assignment multiplicatively. For `Q(ζ_m)/Q`, an unramified prime `p ∤ m` maps to the automorphism `ζ_m ↦ ζ_m^p`; the map's domain is an ideal group, and its target is a Galois group. ([Caroline Nunn, *Class Field Theory Motivation*, cyclotomic-field example](https://people.math.wisc.edu/~cnunn/artinmap.pdf))

That makes “Artin” a plausible *sound-alike/name-confusion hypothesis*, especially next to cyclotomic fields and homomorphisms—but the transcript explicitly says “Arden,” so correcting the screenplay to “Artin” would be speculation. Also, the Artin map is not a generic decryption routine and does not by itself produce ring homomorphisms “for principal orders.”

### “Principal orders” (a real, older term)

This phrase is not automatically nonsense. In algebraic number theory, an **order** in a number field is a subring of its ring of integers with the same fraction field; the maximal order is the full ring of integers `O_K`. Some references call `O_K` the *principal order* (or *Hauptordnung*). ([PlanetMath, “Orders in a number field”](https://planetmath.org/ordersinanumberfield); [Encyclopedia of Mathematics, “Algebraic number theory”](https://encyclopediaofmath.org/wiki/Algebraic_number_theory))

So “principal orders within each field” can point to genuine objects. What the screenplay does not provide is a definition of the proposed homomorphisms (source, target, and rule), what these maps accomplish, or how they would speed up a computation. NFS itself does use explicit ring homomorphisms, but they are polynomial-evaluation/reduction maps chosen to connect number-field arithmetic with arithmetic modulo `N`; that does not validate Janek's unspecified construction.

### “Gaussian proportions” (rhetorical phrasing, not a named method)

“Of Gaussian proportions” reads as wordplay on “of biblical proportions.” It is not the name of a “Gaussian field decryptor.” Gaussian rationals `Q(i)` and Gaussian integers `Z[i]` are well-defined; discrete Gaussian distributions also appear in lattice cryptography, but those are separate concepts and neither supplies an algorithm for arbitrary ciphertext. The dialogue itself gives no mathematical definition tying either usage to Janek's claimed shortcut.

## Important precision about norm and trace

A norm and a trace are not both ring homomorphisms:

- `N_{K/Q}` is multiplicative: `N(ab)=N(a)N(b)`. On nonzero elements it is a group homomorphism `K× → Q×`, but in general it is **not additive** and is not a ring homomorphism.
- `Tr_{K/Q}` is additive and `Q`-linear, but in general it is **not multiplicative** and is not a ring homomorphism.
- The two evaluation maps used in the NFS outline above really are ring homomorphisms. They should not be conflated with norm/trace.

So a sound toy can implement cyclotomic polynomial arithmetic, automorphisms, norm, and trace for learning—but it would demonstrate algebra, not decrypt Janek's screen.

## Relationship to the recovered press-kit data

The press-kit executable's actual protected-library layer is already independently identified and byte-tested: key word `0xEC70` seeds the GRASP 4.00d permutation; the decoder applies its inverse substitution to GL-member bytes. The apparent opening display noise is generated by GRASP scripts, and `movie2.txt` explicitly calls its filler “gibberish.” The lecture wording is screenplay dialogue, not a specification for a second cryptographic transform. No NFS, cyclotomic-field, Artin-reciprocity, or Gaussian-distribution routine has been tied to the executable's bytes.

## Research limits

GitHub access was used to verify the screenplay wording and search for an independent “Arden map”/Sneakers implementation; no relevant implementation surfaced. Archive.org and the requested metasearch/protocol sites were not queried in this pass. The local repository's Internet Archive provenance notes are not a fresh external retrieval.

## Source checks added for the standalone reference panel (2026-11-17)

The following primary or reference texts were fetched and checked while adding the Black Box panel; they support terminology only, not an interpretation of the screenplay as a real algorithm:

- The pinned MICA screenplay transcript, scene 23, reads “Using the Arden map” and “a breakthrough of gaussian proportions.” The user-facing page preserves both exact words and does not silently normalize the name to Artin. [Pinned transcript](https://github.com/usc-sail/mica-scriptsonscreen-scripts/blob/b67da7c3456efb8f241796aff337f5e332af4d5c/scripts/0105435/script.txt).
- Jeff Erickson's *Models of Computation*, §2.2, states Arden's Rule for language equations. [Reference PDF](https://jeffe.cs.illinois.edu/teaching/algorithms/models/02-regular.pdf).
- Caroline Nunn's *Class Field Theory Motivation* defines the Artin map for suitable ideals and gives the cyclotomic-field Frobenius example. [Reference PDF](https://people.math.wisc.edu/~cnunn/artinmap.pdf).
- Kiran S. Kedlaya, *Notes on Class Field Theory*, section “Generalized ideal class groups and the Artin reciprocity law” (`sec_artinrec`), verified against repository revision `bd7abab0db7f870a094e5685b07c112f0513431b` (2025-12-17). The section defines the Artin map on a suitable ideal group for an abelian extension and explicitly places the `Q(ζ_m)/Q` cyclotomic reciprocity construction as its motivating example. This is a modern textbook-note cross-check, not evidence that the screenplay's “Arden” means “Artin.” [Pinned section source](https://github.com/kedlaya/cft/blob/bd7abab0db7f870a094e5685b07c112f0513431b/source/sec_artinrec.ptx); [repository and authorship](https://github.com/kedlaya/cft/blob/bd7abab0db7f870a094e5685b07c112f0513431b/README.md).
- Lenstra, Lenstra, Manasse, and Pollard describe the Number Field Sieve as an integer-factoring method and its relation-collection/arithmetic setup; Steven Byrnes gives a separate expository account. [Lenstra et al.](https://wstein.org/129/references/Lenstra-Lenstra-Manasse-Pollard-The%20number%20field%20sieve.pdf) · [Byrnes](https://www.sjbyrnes.com/math129-finalpaper.pdf).
- PlanetMath's “Orders in a number field” explicitly calls the maximal order the “principal order”; the *Encyclopedia of Mathematics* overview discusses Gaussian numbers and splitting of primes. These are context references, not evidence that the dialogue's phrase “Gaussian proportions” names a technique. [PlanetMath](https://planetmath.org/ordersinanumberfield) · [Encyclopedia of Mathematics](https://encyclopediaofmath.org/wiki/Algebraic_number_theory).

The standalone panel now states that “Gaussian proportions” is not a named factoring/decryption algorithm and that the mathematics sources do not add a decoder to the byte-tested GRASP reader.
