// Trusted authored data-only entry; no imports/config/code supplied by a user.
import { createAcmeCore } from './acme-core.mjs';
import { createAcmeWorkerProtocol } from './acme-worker.mjs';
import { reverseParagraphs } from './acme-suite-core.mjs';
import { stripCssSource } from './acme-css-source.mjs';
const base = createAcmeCore();
const core = Object.freeze({ ...base, stripCssSource, transformText(input, operation) { return operation === 'reverse-paragraphs' ? reverseParagraphs(input) : base.transformText(input, operation); } });
const protocol = createAcmeWorkerProtocol({ core, post: message => self.postMessage(message) });
self.addEventListener('message', event => protocol.handle(event.data));
