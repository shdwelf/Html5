// Original synthetic protocol packets; never a public radio capture.
import { createServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { once } from 'node:events';
export function kiwiMessage(text) { return Buffer.concat([Buffer.from('MSG\0'), Buffer.from(text)]); }
export function kiwiIQ({ sequence = 1, flags = 8, samples = [[16384, -8192], [-32768, 32767]], smeter = 570 } = {}) {
  const b = Buffer.alloc(20 + samples.length * 4); b.write('SND'); b[3] = flags; b.writeUInt32LE(sequence >>> 0, 4); b.writeUInt16BE(smeter, 8); b.writeUInt32LE(1700000000, 12);
  samples.forEach(([i, q], n) => { b.writeInt16BE(i, 20 + n * 4); b.writeInt16BE(q, 22 + n * 4); }); return b;
}
export async function kiwiFixture({ invalid = false } = {}) {
  const http = createServer(), wss = new WebSocketServer({ server: http }), commands = [], urls = []; let connections = 0, closed = 0;
  wss.on('connection', (socket, req) => {
    connections++; urls.push(req.url); socket.on('close', () => closed++); let timer, started = false, sequence = 0;
    socket.on('message', message => {
      const command = message.toString(); commands.push(command);
      if (command === 'SET auth t=kiwi p=') socket.send(kiwiMessage('badp=0 audio_rate=12000 sample_rate=12000'));
      if (command.startsWith('SET mod=iq ') && !started) {
        started = true;
        const samples = Array.from({ length: 512 }, (_, i) => [Math.round(22000 * Math.cos(2 * Math.PI * i / 16)), Math.round(22000 * Math.sin(2 * Math.PI * i / 16))]);
        timer = setInterval(() => { if (socket.readyState === WebSocket.OPEN) socket.send(kiwiIQ({ sequence: sequence++, flags: invalid ? 16 : 8, samples })); }, 45);
      }
    });
    socket.on('close', () => clearInterval(timer));
  });
  http.listen(0, '127.0.0.1'); await once(http, 'listening'); const port = http.address().port;
  return {
    receivers: [{ id: 'owned-fixture', label: 'Synthetic Kiwi protocol fixture', url: 'ws://receiver.example:8073/' }],
    resolveReceiver: async () => () => { throw new Error('Fixture resolver must not be used for real network access.'); },
    makeUpstream: (url, options) => { if (url.hostname !== 'receiver.example' || options.followRedirects !== false) throw new Error('Unsafe test relay'); return new WebSocket(`ws://127.0.0.1:${port}${url.pathname}`, { perMessageDeflate: false }); },
    commands, urls, get connections() { return connections; }, get closed() { return closed; },
    async close() { for (const client of wss.clients) client.terminate(); await new Promise(r => wss.close(r)); await new Promise(r => http.close(r)); },
  };
}
