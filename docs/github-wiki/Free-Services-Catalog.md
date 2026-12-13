# Free Services Catalog

Curated catalog of free tiers and self-hostable services. **Durability** grades how much you should trust the offering to exist unchanged next year: `stable` (safe to build on), `volatile` (terms shift, keep a migration path), `fragile` (single operator or approval-gated; expect outages/closures).

## Cloud storage / sync

| Name | Category | What | URL | Durability | Limit | Note |
|---|---|---|---|---|---|---|
| Nextcloud — official provider list | cloud | directory of free 2GB+ accounts | https://nextcloud.com/providers/ | stable | 2 GB+ | Simple Signup programme; vets providers |
| nextcloud_providers (GitHub) | cloud | community list | https://github.com/thetuxinator/nextcloud_providers | stable | 2 GB+ | curated, maintained |
| tcrserver.de | cloud | Nextcloud with Collabora | https://www.tcrserver.de/nextcloud | volatile | 3 GB | German; office suite bundled |
| Nextcloud self-host | cloud | yours | https://nextcloud.com/install/ | stable | your disk | docker image, no third party |
| ownCloud self-host | cloud | yours | https://owncloud.com/download-server/ | stable | your disk | the fork Nextcloud split from |
| ownCloud.online | cloud | hosted ownCloud | https://owncloud.online/ | volatile | 2 GB | vendor-run, paid above |

## Email

| Name | Category | What | URL | Durability | Limit | Note |
|---|---|---|---|---|---|---|
| Proton Mail | email | encrypted mail | https://proton.me/mail | stable | 1 GB, 150/day | Swiss, no ad scan |
| Tuta | email | encrypted mail | https://tuta.com/ | stable | 1 GB | no IMAP on free |
| Mailfence | email | encrypted mail | https://mailfence.com/ | stable | 500 MB | IMAP/SMTP on free — rare |
| Disroot | email | collective suite | https://disroot.org/ | volatile | 1 GB | invite waves; also cloud and XMPP |
| Riseup | email | activist mail | https://riseup.net/ | volatile | ~ | invite required, often closed |
| cock.li | email | no-frills mail | https://cock.li/ | fragile | ~ | single operator, IMAP |
| Zoho Mail | email | business mail | https://www.zoho.com/mail/ | stable | 5 users | custom domain, no IMAP on free |
| GMX | email | consumer mail | https://www.gmx.com/ | stable | ~ | ad-supported |
| Yandex Mail | email | consumer mail | https://mail.yandex.com/ | stable | ~ | ownership changed 2024 |

## Hosting

| Name | Category | What | URL | Durability | Limit | Note |
|---|---|---|---|---|---|---|
| GitHub Pages | hosting | static | https://pages.github.com/ | stable | 1 GB, 100 GB/mo | no server-side |
| Cloudflare Pages | hosting | static + functions | https://pages.cloudflare.com/ | stable | 500 builds/mo | free functions tier |
| Netlify | hosting | static | https://www.netlify.com/ | stable | 100 GB/mo | tier shrank repeatedly |
| Vercel | hosting | static + serverless | https://vercel.com/ | stable | 100 GB/mo | hobby is non-commercial |
| Neocities | hosting | static, indie web | https://neocities.org/ | stable | 1 GB | hand-written HTML |
| Codeberg Pages | hosting | static | https://codeberg.org/ | stable | 1 GB | EU nonprofit |
| Surge.sh | hosting | static CLI | https://surge.sh/ | volatile | ~ | publish from terminal |
| Hugging Face Spaces | hosting | Docker or static | https://huggingface.co/spaces | stable | 2 vCPU / 16 GB | free CPU; sleeps, public by default; the only free host that builds a Docker image |
| Alwaysdata | hosting | shared hosting | https://www.alwaysdata.com/ | stable | 100 MB | SSH, PHP, MySQL |
| Serv00 | hosting | shared hosting | https://www.serv00.com/ | fragile | 3 GB | manual approval |
| InfinityFree | hosting | PHP hosting | https://infinityfree.com/ | volatile | 5 GB | ad-injected, no SSH |
| Oracle Cloud Always Free | hosting | VPS | https://www.oracle.com/cloud/free/ | volatile | 2 OCPU / 12 GB | halved in 2026, signups rejected |
| Play with Docker | hosting | browser Docker lab | https://labs.play-with-docker.com/ | volatile | 4 h sessions | disposable lab; see the `pwd.sh` bootstrap pattern |

## Shell accounts

| Name | Category | What | URL | Durability | Limit | Note |
|---|---|---|---|---|---|---|
| SDF Public Access UNIX | shell | shell, gopher, mail | https://sdf.org/ | stable | ~ | est. 1987, paid tiers |
| Blinkenshell | shell | shell account | https://blinkenshell.org/ | volatile | ~ | signup over SSH port 2222 |
| Grex | shell | shell account | https://www.grex.org/ | fragile | ~ | application by mail |
| Hashbang | shell | shell account | https://hashbang.sh/ | volatile | ~ | signup via SSH |
| tilde.town | shell | social tilde | https://tilde.town/ | volatile | ~ | communal, waitlist |
| tilde.club | shell | social tilde | https://tilde.club/ | fragile | ~ | the 2014 original |
| IRCNow Liberty Shells | shell | OpenBSD shell | https://ircnow.org/ | fragile | ~ | request in channel |
| Ctrl-C Club | shell | shell account | https://ctrl-c.club/ | fragile | ~ | manual approval |
| DWShells directory | shell | provider index | https://shells.darkworld.network/providers/ | stable | n/a | free and paid list |

## SSH tunnels / VPN

| Name | Category | What | URL | Durability | Limit | Note |
|---|---|---|---|---|---|---|
| localhost.run | ssh | reverse tunnel | https://localhost.run/ | volatile | ~ | ssh -R, random subdomain |
| Pinggy | ssh | reverse tunnel | https://pinggy.io/ | volatile | 60 min | sessions capped hourly |
| serveo | ssh | reverse tunnel | https://serveo.net/ | fragile | ~ | long outage history |
| Cloudflare Tunnel | ssh | tunnel | https://developers.cloudflare.com/cloudflare-one/ | stable | ~ | needs a domain on CF |
| Tailscale | ssh | mesh VPN | https://tailscale.com/ | stable | 3 users, 100 devices | SSH over the tailnet |
| ngrok | ssh | tunnel | https://ngrok.com/ | stable | 1 endpoint | random URL each restart |
| Proton VPN Free | vpn | WireGuard/OpenVPN | https://protonvpn.com/free-vpn | stable | unlimited data, 1 device, ~5 countries | only uncapped audited free tier; no port forwarding |
| Windscribe Free | vpn | WireGuard/OpenVPN | https://windscribe.com/ | stable | 10 GB/month | more countries; email confirm to activate |
| Cloudflare WARP | vpn | WireGuard | https://1.1.1.1/ | stable | unlimited | not a real geo-VPN; no country choice |
| Tailscale | vpn | mesh | https://tailscale.com/ | stable | 3 users | your own devices only, no exit nodes on free |
| WireGuard self-host | vpn | yours | https://www.wireguard.com/ | stable | your VPS | one config file, no vendor |
| Mullvad | vpn | paid | https://mullvad.net/ | stable | €5/mo, no free tier | listed because it needs no account |

## IRC

| Name | Category | What | URL | Durability | Limit | Note |
|---|---|---|---|---|---|---|
| Libera Chat | irc | network | https://libera.chat/ | stable | ~ | FOSS home network, SASL |
| OFTC | irc | network | https://www.oftc.net/ | stable | ~ | Debian and FOSS |
| IRCNow | irc | network + bouncer + shell | https://ircnow.org/ | fragile | ~ | !bnc, !shell in channel |
| Rizon | irc | network | https://rizon.net/ | stable | ~ | general purpose |
| Hackint | irc | network | https://hackint.org/ | volatile | ~ | invite culture |
| bnc4free | irc | bouncer | https://bnc4free.com/ | volatile | ~ | ZNC hosting |
| IRC Fiber | irc | bouncer + web client | https://ircfiber.com/ | volatile | ~ | TLS, SASL |
| IRC Today | irc | bouncer | https://irctoday.com/ | volatile | ~ | browser management |
| ZNC self-host | irc | bouncer | https://wiki.znc.in/ | stable | your box | what the services run |
| Ergo self-host | irc | server | https://ergo.chat/ | stable | your box | IRCv3, single binary |

## Media / photos

| Name | Category | What | URL | Durability | Limit | Note |
|---|---|---|---|---|---|---|
| Jellyfin self-host | media | yours | https://jellyfin.org/ | stable | your disk | free forever, no account, no premium tier |
| Jellyfin on Railway | media | managed deploy | https://railway.com/ | volatile | trial credit | needs attached storage for libraries |
| Plex free | media | hosted metadata + apps | https://www.plex.tv/ | stable | free tier | needs account; hardware transcode behind Plex Pass |
| Emby free | media | server | https://emby.media/ | stable | free tier | most features, some gated |
| Kodi | media | local player | https://kodi.tv/ | stable | ~ | not a server; local playback only |
| Navidrome self-host | media | music streaming | https://www.navidrome.org/ | stable | your disk | Subsonic-compatible, light |
| Immich self-host | media | photo library | https://immich.app/ | stable | your disk | closest thing to a Google Photos replacement |
| PhotoPrism self-host | media | photo library | https://www.photoprism.app/ | stable | your disk | AI tagging, heavier |

## DNS / paste / monitoring

| Name | Category | What | URL | Durability | Limit | Note |
|---|---|---|---|---|---|---|
| NextDNS | dns | filtering resolver | https://nextdns.io/ | stable | 300k queries/mo | free tier, per-profile |
| AdGuard DNS | dns | filtering resolver | https://adguard-dns.io/ | stable | ~ | public resolver, no account needed |
| Quad9 | dns | resolver | https://quad9.net/ | stable | unlimited | malware blocking, no filtering config |
| paste.rs | paste | plain text | https://paste.rs/ | volatile | ~ | 30-day expiry, curl one-liner |
| 0x0.st | paste | file host | https://0x0.st/ | volatile | size-based expiry | long-lived for small files |
| dpaste.org | paste | pastebin | https://dpaste.org/ | volatile | 7-day option | API takes form data |
| Uptime Kuma self-host | monitor | uptime | https://github.com/louislam/uptime-kuma | stable | your box | docker, notifications to 90+ services |
| Healthchecks.io | monitor | cron dead-man switch | https://healthchecks.io/ | stable | 20 checks free | ping URL per job; alerts on silence |

## Local AI lab (from the attached lab configs)

| Name | Category | What | URL | Durability | Limit | Note |
|---|---|---|---|---|---|---|
| Ollama self-host | ai | local LLM runtime | https://ollama.com/ | stable | your GPU/CPU | `ollama pull` + `ollama cp` to snapshot a tuned model |
| LiteLLM self-host | ai | OpenAI-compatible proxy | https://github.com/BerriAI/litellm | stable | your box | fronts ollama/anthropic behind one `/v1` with a master key |
| Open WebUI self-host | ai | chat UI | https://github.com/open-webui/open-webui | stable | your box | sits behind Caddy basic-auth on :8080 |
| llama.cpp server | ai | GGUF runner | https://github.com/ggml-org/llama.cpp | stable | your GPU | `--jinja -c 32768 -ngl 99`; for split-file models Ollama cannot pull |
| HF Spaces + Ollama Dockerfile | ai | free hosted LLM | https://huggingface.co/spaces | volatile | 2 vCPU, sleeps | entrypoint must pull a model at boot; port 7860 |

---

*Encoded copies of this page: [Base64](catalogs/Free-Services-Catalog.md.b64) · [uuencode](catalogs/Free-Services-Catalog.md.uue) — decode with the CyberChef kitchen's `From Base64` / `UUDecode` recipes.*
