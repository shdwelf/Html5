import net from "node:net";
import crypto from "node:crypto";
import { parseStatusLine, encodeCommand } from "./protocol.mjs";
import { sealEnvelope, openEnvelope } from "./crypto.mjs";

export class SmolmailClient {
  /**
   * @param {object} [options]
   * @param {object} [options.identity] - smolmail identity object from generateIdentity()
   */
  constructor(options = {}) {
    this.identity = options.identity ?? null;
    this.socket = null;
    this.challengeNonce = null;
    this.buffer = Buffer.alloc(0);
    this.pendingReads = [];
  }

  /**
   * Connects to a smolmail server over TCP and handles challenge authentication.
   */
  async connect(host = "127.0.0.1", port = 1970) {
    return new Promise((resolve, reject) => {
      this.socket = net.createConnection({ host, port }, () => {
        // Connected, waiting for 100 CHALLENGE
      });
      this.socket.setNoDelay(true);

      this.socket.on("data", (chunk) => {
        this.buffer = Buffer.concat([this.buffer, chunk]);
        this._dispatchReads();
      });

      this.socket.once("error", reject);

      // Read initial 100 CHALLENGE line
      this._readLine()
        .then(async (line) => {
          const { status, meta } = parseStatusLine(line);
          if (status !== 100) {
            throw new Error(`Expected 100 CHALLENGE, got ${status} ${meta}`);
          }
          const nonceHex = meta.replace(/^CHALLENGE\s+/, "").trim();
          this.challengeNonce = Buffer.from(nonceHex, "hex");

          // If identity provided, authenticate automatically
          if (this.identity) {
            await this.authenticate();
          }
          resolve(this);
        })
        .catch(reject);
    });
  }

  /**
   * Operation 1: Authenticate mailbox owner using Ed25519 signature of the challenge nonce.
   */
  async authenticate() {
    if (!this.identity) throw new Error("No identity available for authentication");
    const sig = crypto.sign(null, this.challengeNonce, this.identity.signing.privateKey);
    const cmd = encodeCommand("AUTH", this.identity.address, sig.toString("hex"));
    this.socket.write(cmd);

    const line = await this._readLine();
    const { status, meta } = parseStatusLine(line);
    if (status !== 200) {
      throw new Error(`AUTH failed: ${status} ${meta}`);
    }
    return true;
  }

  /**
   * Operation 2: Direct delivery of a sealed envelope to a recipient mailbox.
   * @param {string} recipientAddress - Recipient address hex
   * @param {Buffer} envelopeBuf - Raw sealed envelope
   * @returns {Promise<string>} Envelope ID
   */
  async sendEnvelope(recipientAddress, envelopeBuf) {
    const header = encodeCommand("SEND", recipientAddress, String(envelopeBuf.length));
    this.socket.write(header);
    this.socket.write(envelopeBuf);

    const line = await this._readLine();
    const { status, meta } = parseStatusLine(line);
    if (status !== 200) {
      throw new Error(`SEND failed: ${status} ${meta}`);
    }
    return meta; // Envelope ID
  }

  /**
   * Convenience: Seals a message and sends it to recipient.
   * Supports both (recipientAddress, plaintext) and (recipientAddress, ignoredXPub, plaintext).
   */
  async sendMessage(recipientAddress, arg2, arg3) {
    if (!this.identity) throw new Error("Sender identity required to seal message");
    const plaintext = arg3 !== undefined ? arg3 : arg2;
    const envelope = sealEnvelope(this.identity, recipientAddress, plaintext);
    return this.sendEnvelope(recipientAddress, envelope);
  }

  /**
   * Operation 3: Queries the server for pending envelope list.
   * @returns {Promise<Array<{ id: string, size: number, receivedAt: number }>>}
   */
  async list() {
    this.socket.write("LIST\r\n");
    const statusLine = await this._readLine();
    const { status, meta } = parseStatusLine(statusLine);
    if (status !== 200) {
      throw new Error(`LIST failed: ${status} ${meta}`);
    }
    const jsonLine = await this._readLine();
    return JSON.parse(jsonLine);
  }

  /**
   * Operation 4: Retrieves raw envelope bytes for an ID.
   * @param {string} envId
   * @returns {Promise<Buffer>}
   */
  async fetch(envId) {
    this.socket.write(encodeCommand("FETCH", envId));
    const statusLine = await this._readLine();
    const { status, meta } = parseStatusLine(statusLine);
    if (status !== 200) {
      throw new Error(`FETCH failed: ${status} ${meta}`);
    }
    const size = parseInt(meta, 10);
    return this._readExact(size);
  }

  /**
   * Convenience: Fetches envelope, decapsulates and verifies it.
   */
  async fetchAndDecrypt(envId) {
    if (!this.identity) throw new Error("Recipient identity required to decrypt");
    const rawEnvelope = await this.fetch(envId);
    return openEnvelope(this.identity, rawEnvelope);
  }

  /**
   * Operation 5: Acknowledges and permanently deletes an envelope from the server.
   * @param {string} envId
   */
  async delete(envId) {
    this.socket.write(encodeCommand("DELETE", envId));
    const line = await this._readLine();
    const { status, meta } = parseStatusLine(line);
    if (status !== 200) {
      throw new Error(`DELETE failed: ${status} ${meta}`);
    }
    return true;
  }

  async close() {
    if (this.socket) {
      this.socket.write("QUIT\r\n");
      this.socket.destroy();
      this.socket = null;
    }
  }

  _readLine() {
    return new Promise((resolve) => {
      this.pendingReads.push({
        type: "line",
        resolve,
      });
      this._dispatchReads();
    });
  }

  _readExact(count) {
    return new Promise((resolve) => {
      this.pendingReads.push({
        type: "exact",
        needed: count,
        resolve,
      });
      this._dispatchReads();
    });
  }

  _dispatchReads() {
    while (this.pendingReads.length > 0 && this.buffer.length > 0) {
      const read = this.pendingReads[0];
      if (read.type === "line") {
        const nlIdx = this.buffer.indexOf("\n");
        if (nlIdx === -1) return;
        let line = this.buffer.subarray(0, nlIdx).toString("utf8");
        if (line.endsWith("\r")) line = line.slice(0, -1);
        this.buffer = this.buffer.subarray(nlIdx + 1);
        this.pendingReads.shift();
        read.resolve(line);
      } else if (read.type === "exact") {
        if (this.buffer.length < read.needed) return;
        const slice = this.buffer.subarray(0, read.needed);
        this.buffer = this.buffer.subarray(read.needed);
        this.pendingReads.shift();
        read.resolve(slice);
      }
    }
  }
}
