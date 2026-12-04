// Generates Affie's voice lines with ElevenLabs.
// Usage (Node 18+, no installs needed), run in the folder that holds .env:
//   node gen_voice.mjs            -> writes voice/<key>.mp3 for every line in voice_lines.json
//   node gen_voice.mjs --list     -> lists the voices on the account
// Reads ELEVENLABS_API_KEY from .env (or the environment). Skips files that already exist.
import fs from 'node:fs';
import path from 'node:path';

const VOICE_NAME = process.env.AFFIE_VOICE || 'Jessica';   // playful, young-sounding premade voice
const MODEL = 'eleven_multilingual_v2';
const SETTINGS = { stability: 0.35, similarity_boost: 0.75, style: 0.55, use_speaker_boost: true, speed: 1.05 };

function readKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  const env = fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : '';
  const m = env.match(/^\s*ELEVENLABS_API_KEY\s*=\s*"?([^"\r\n]+)"?/m);
  if (!m) { console.error('No ELEVENLABS_API_KEY in .env'); process.exit(1); }
  return m[1].trim();
}
const KEY = readKey();
const H = { 'xi-api-key': KEY };

const vr = await fetch('https://api.elevenlabs.io/v1/voices', { headers: H });
if (!vr.ok) { console.error('Could not list voices:', vr.status, await vr.text()); process.exit(1); }
const voices = (await vr.json()).voices;
if (process.argv.includes('--list')) { for (const v of voices) console.log(v.voice_id, v.name, v.labels ? JSON.stringify(v.labels) : ''); process.exit(0); }
const voice = voices.find(v => v.name.toLowerCase().startsWith(VOICE_NAME.toLowerCase())) || voices[0];
console.log('Using voice:', voice.name, voice.voice_id);

const lines = JSON.parse(fs.readFileSync(new URL('./voice_lines.json', import.meta.url)));
fs.mkdirSync('voice', { recursive: true });
let made = 0, skipped = 0;
for (const [key, text] of Object.entries(lines)) {
  const out = path.join('voice', key + '.mp3');
  if (fs.existsSync(out)) { skipped++; continue; }
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice.voice_id}?output_format=mp3_44100_128`, {
    method: 'POST', headers: { ...H, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, model_id: MODEL, voice_settings: SETTINGS }),
  });
  if (!r.ok) { console.error('FAILED', key, r.status, await r.text()); continue; }
  fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
  made++; console.log('ok', key);
}
console.log(`Done: ${made} made, ${skipped} already there. Upload the voice folder to the p5 sketch (keep the name "voice").`);
