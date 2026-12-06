import { createAcmeCore } from './acme-core.mjs';
import { createAcmeWorkerProtocol } from './acme-worker.mjs';
const protocol = createAcmeWorkerProtocol({ core: createAcmeCore(), post: value => self.postMessage(value) });
self.addEventListener('message', event => protocol.handle(event.data));
