// backend/src/services/whisperService.ts
import OpenAI from 'openai';
import { Readable } from 'stream';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function transcribeAudio(audioBuffer: Buffer, language = 'de'): Promise<string> {
  // Convert buffer to a readable file-like object
  const file = new File([audioBuffer], 'audio.wav', { type: 'audio/wav' });

  const response = await openai.audio.transcriptions.create({
    file,
    model: 'whisper-1',
    language,
    response_format: 'text',
  });

  return typeof response === 'string' ? response.trim() : '';
}
