import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ServerMsg } from '@tk/shared';

const { sent, handlers } = vi.hoisted(() => ({ sent: [] as { t: string; op?: string }[], handlers: [] as ((m: unknown) => void)[] }));
vi.mock('../src/net.js', () => ({ net: { send: (m: { t: string }) => sent.push(m), on: (h: (m: unknown) => void) => (handlers.push(h), () => undefined) } }));
vi.mock('../src/store.js', () => ({ store: { playerId: 'a' } }));
vi.mock('../src/voice/radio-fx.js', () => ({ RadioChannel: class { close(): void {} set(): void {} } }));

const say = (m: Partial<ServerMsg> & { t: string }) => handlers.forEach((h) => h(m));
const track = () => ({ enabled: true, stopped: false, stop() { this.stopped = true; } });
const streamOf = (t: ReturnType<typeof track>) => ({ getTracks: () => [t], getAudioTracks: () => [t] });
let grant: (s: unknown) => void;
let pcs: { closed: boolean }[];
let VoiceClient: typeof import('../src/voice/voice.js')['VoiceClient'];

beforeEach(async () => {
  sent.length = 0;
  handlers.length = 0;
  pcs = [];
  vi.useFakeTimers();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => new Promise((r) => (grant = r)) } });
  const n = () => ({ connect: () => n(), gain: {}, fftSize: 8, getByteTimeDomainData: () => undefined });
  vi.stubGlobal('AudioContext', class { createGain = n; createAnalyser = n; createMediaStreamSource = n; close = async () => undefined; });
  vi.stubGlobal('RTCPeerConnection', class {
    closed = false; localDescription = { sdp: 'x' };
    constructor() { pcs.push(this); }
    addTrack(): void {}
    async createOffer() { return {}; }
    async setLocalDescription(): Promise<void> {}
    close(): void { this.closed = true; }
  });
  vi.resetModules();
  ({ VoiceClient } = await import('../src/voice/voice.js'));
  handlers.length = 0;
});

const peers = { t: 'voice', op: 'peers', peers: [{ playerId: 'b', callsign: 'B', ship: 'X', sameShip: false }] } as never;

describe('voice radio', () => {
  it('leaving while the browser still asks for the microphone gives it straight back', async () => {
    const v = new VoiceClient();
    const mic = track();
    const joining = v.join();
    v.leave();
    grant(streamOf(mic));
    await joining;
    expect(mic.stopped).toBe(true);
    expect(v.joined).toBe(false);
    expect(v.joining).toBe(false);
    expect(sent).toEqual([]);
  });

  it('after a reconnect closes the old lines and joins the net again', async () => {
    const v = new VoiceClient();
    const mic = track();
    const joining = v.join();
    grant(streamOf(mic));
    await joining;
    say(peers);
    expect(pcs).toHaveLength(1);
    v.ptt(true);
    sent.length = 0;
    say({ t: 'welcome', resume: true } as never);
    expect(pcs[0]!.closed).toBe(true);
    expect(sent.map((m) => m.op)).toEqual(['leave', 'join']);
    expect(v.joined).toBe(true);
    expect(v.pttHeld).toBe(false);
    expect(mic.stopped).toBe(false);
    say(peers);
    expect(pcs).toHaveLength(2);
    expect(v.peers.size).toBe(1);
  });

  it('switches off when the match is gone after the reconnect', async () => {
    const v = new VoiceClient();
    const mic = track();
    const joining = v.join();
    grant(streamOf(mic));
    await joining;
    say({ t: 'welcome', resume: false } as never);
    expect(v.joined).toBe(false);
    expect(mic.stopped).toBe(true);
  });
});
