// backend/src/services/elevenLabsService.ts
import axios from 'axios';

const API_KEY = process.env.ELEVENLABS_API_KEY!;
const DEFAULT_VOICE_ID = 'pNInz6obpgDQGcFmaJgB'; // Adam - natural German voice

export async function synthesizeSpeech(text: string, voiceId?: string | null): Promise<Buffer> {
  const vid = voiceId || DEFAULT_VOICE_ID;

  const response = await axios.post(
    `https://api.elevenlabs.io/v1/text-to-speech/${vid}/stream`,
    {
      text,
      model_id: 'eleven_multilingual_v2',
      voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.3, use_speaker_boost: true },
    },
    {
      headers: { 'xi-api-key': API_KEY, 'Content-Type': 'application/json' },
      responseType: 'arraybuffer',
    }
  );

  return Buffer.from(response.data);
}

export async function listVoices(): Promise<any[]> {
  const response = await axios.get('https://api.elevenlabs.io/v1/voices', {
    headers: { 'xi-api-key': API_KEY },
  });
  return response.data.voices;
}

export async function cloneVoice(name: string, audioFiles: Buffer[]): Promise<string> {
  const FormData = (await import('form-data')).default;
  const form = new FormData();
  form.append('name', name);
  audioFiles.forEach((buf, i) => form.append('files', buf, { filename: `sample_${i}.mp3` }));

  const response = await axios.post('https://api.elevenlabs.io/v1/voices/add', form, {
    headers: { 'xi-api-key': API_KEY, ...form.getHeaders() },
  });
  return response.data.voice_id;
}
