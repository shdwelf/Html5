# Network Topology / NetScope

Maintained offline replacements for the imported `network-topology-scanner (1).html` and `netscope.html`. The imported documents are preserved unchanged in `apps/`; their browser-probe, DHCP, gateway, port-state and bypass claims are **not** inherited as verified capabilities. Both entries share this original, zero-dependency local engine. NetScope opens the subnet detective; Network Topology opens the evidence map.

## Actual capabilities

- Canonical IPv4 and IPv6 parsing, exact BigInt CIDR arithmetic, IPv4 /31 and /32, IPv6 /0 through /128, and peer/gateway subnet membership. This is arithmetic, not reachability testing.
- A bounded JSON or Nmap XML file/paste import. Maximum 2 MiB, 256 hosts, 256 ports per host and 1,024 explicit edges. DTDs/entities are refused. Inputs are validated before replacing the current report.
- Keyboard/click host selection, text filtering, reported port details, and real sanitized JSON and standalone SVG downloads.
- Explicitly labelled synthetic TEST-NET/2001:db8:: examples. An imported scan is a reported historical assertion, not independently verified current state.
- No network I/O, LAN enumeration, STUN, DHCP discovery, raw sockets, Nmap execution, automatic persistence, accounts, relays or telemetry. `connect-src 'none'` is intentional in both offline and network Android profiles.

Nmap imports retain only addresses, one hostname, bounded port/protocol/state/service fields and an optional report-finished timestamp. Scripts, MAC addresses, credentials, command lines and raw banners are discarded. Host discovery does not prove links, so Nmap XML does **not** synthesize topology edges. The SVG layout is schematic: distances and physical connectivity are not measured.

## JSON schema 1

```json
{
  "schema": 1,
  "source": "My authorized observations",
  "observedAt": null,
  "synthetic": false,
  "hosts": [
    {"address":"192.0.2.1","label":"Example router","ports":[]},
    {"address":"192.0.2.20","label":"Example endpoint","ports":[
      {"port":443,"protocol":"tcp","state":"open","service":"https"}
    ]}
  ],
  "edges": [{"from":"192.0.2.1","to":"192.0.2.20","kind":"reported-link"}]
}
```

`observedAt` is a UTC ISO timestamp supplied by the report, or null. `trace-hop` is the other edge kind; it does not mean a directly attached physical link. Unknown fields, duplicate canonical hosts/ports/edges and dangling/self edges fail closed. Report addresses/labels may be sensitive: nothing is saved automatically, and exports are user initiated. Select an on-device file destination if you do not want a cloud storage provider.

Build: `node scripts/build-backlog-apps.mjs`. Validate: `node scripts/build-backlog-apps.mjs --check`, Node contracts and `node tests/backlog-apps-browser.mjs`. The browser/Android copies and deterministic XDCs share the same source. Device acceptance is separate from local browser tests.
