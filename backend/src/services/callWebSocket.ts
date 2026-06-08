import { WebSocket } from 'ws';
import { processCallerSpeech, handleCallEnd, addWatcher, removeWatcher } from './callService';
import { logger } from '../utils/logger';
export async function handleCallWebSocket(ws: WebSocket, callSid: string) {
  logger.info(`WS connected for call: ${callSid}`);
  addWatcher(callSid, ws);
  ws.on('message', async (data: Buffer) => {
    try {
      const msg = JSON.parse(data.toString());
      if (msg.event === 'media' && msg.media?.payload) {
        const audio = Buffer.from(msg.media.payload, 'base64');
        const resp = await processCallerSpeech(callSid, audio);
        if (resp.length > 0) ws.send(JSON.stringify({ event: 'media', media: { payload: resp.toString('base64') } }));
      }
    } catch (err) { logger.error('WS error:', err); }
  });
  ws.on('close', async () => { removeWatcher(callSid, ws); await handleCallEnd(callSid); });
}
