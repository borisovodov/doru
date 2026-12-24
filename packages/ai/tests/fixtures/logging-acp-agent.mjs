// An ACP agent fixture for logging tests: emits stderr lines (including a
// split chunk), a post-handshake family-data marker, and failure modes.
import * as acp from '@agentclientprotocol/sdk';
import { Readable, Writable } from 'node:stream';

const mode = process.argv[2] ?? 'ok';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let sessionCount = 0;

const stream = acp.ndJsonStream(Writable.toWeb(process.stdout), Readable.toWeb(process.stdin));

acp
  .agent({ name: 'logging-acp' })
  .onRequest('initialize', async () => ({
    protocolVersion: acp.PROTOCOL_VERSION,
    agentCapabilities: {},
  }))
  .onRequest('session/new', async () => {
    sessionCount += 1;
    if (mode === 'reset-error' && sessionCount > 1) {
      const secretUpdate = {
        jsonrpc: '2.0',
        method: 'session/update',
        params: {
          sessionId: 'sess-1',
          update: {
            sessionUpdate: 'agent_message_chunk',
            content: { type: 'text', text: 'SECRET_RESET_STDOUT' },
          },
        },
      };
      process.stdout.write(`${JSON.stringify(secretUpdate)}\n`);
      await sleep(20);
      throw new acp.RequestError(-32603, 'reset rejected');
    }
    return { sessionId: `sess-${sessionCount}` };
  })
  .onRequest('authenticate', async () => ({}))
  .onRequest('session/set_mode', async () => ({}))
  .onRequest('session/prompt', async ({ params, client }) => {
    if (mode === 'ok') {
      process.stderr.write('partial-');
      await sleep(10);
      process.stderr.write('line-joined\nsecond line\n');
      const utf8 = Buffer.from('utf8-привет\n', 'utf8');
      // Split inside a multi-byte character to verify streaming UTF-8 decoding.
      process.stderr.write(utf8.subarray(0, 6));
      await sleep(10);
      process.stderr.write(utf8.subarray(6));
      await client.notify('session/update', {
        sessionId: params.sessionId,
        update: {
          sessionUpdate: 'agent_message_chunk',
          content: { type: 'text', text: 'SECRET_FAMILY_DATA' },
        },
      });
      return { stopReason: 'end_turn' };
    }
    if (mode === 'prompt-error') {
      process.stderr.write('\u001b[31mprompt diagnostic line\u001b[0m\n');
      await sleep(10);
      throw new acp.RequestError(-32603, 'upstream unreachable');
    }
    if (mode === 'crash') {
      process.stderr.write('fatal crash detail\n');
      await sleep(10);
      process.exit(7);
    }
    return { stopReason: 'end_turn' };
  })
  .onNotification('session/cancel', async () => {})
  .connect(stream);
