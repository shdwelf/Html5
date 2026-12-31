/**
 * smolmail Wire Protocol Framing & Command Definitions
 *
 * Five atomic operations:
 *   1. CONNECT / AUTH
 *   2. SEND <recipient> <size>\r\n<bytes>
 *   3. LIST\r\n
 *   4. FETCH <id>\r\n
 *   5. DELETE <id>\r\n
 */

export const STATUS_CODES = {
  CHALLENGE: 100,
  OK: 200,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  INTERNAL_ERROR: 500,
};

/**
 * Parses a single line response from the server:
 * "<STATUS> <REASON_OR_DATA>\r\n"
 */
export function parseStatusLine(line) {
  const trimmed = line.trim();
  const spaceIdx = trimmed.indexOf(" ");
  if (spaceIdx === -1) {
    const code = parseInt(trimmed, 10);
    return { status: isNaN(code) ? 500 : code, meta: "" };
  }
  const code = parseInt(trimmed.slice(0, spaceIdx), 10);
  const meta = trimmed.slice(spaceIdx + 1).trim();
  return { status: isNaN(code) ? 500 : code, meta };
}

/**
 * Encodes a command line.
 */
export function encodeCommand(cmd, ...args) {
  return [cmd, ...args].join(" ") + "\r\n";
}
