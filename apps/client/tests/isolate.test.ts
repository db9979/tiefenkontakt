import { describe, expect, it } from 'vitest';
import { isolator } from '../src/isolate.js';

describe('isolator', () => {
  it('a throwing effect stops neither the caller nor the others, and is reported once', () => {
    const seen: string[] = [];
    const run = isolator((_e, name) => seen.push(name));
    let ok = 0;
    for (let i = 0; i < 5; i++) {
      run('audio', () => { throw new Error('non-finite'); });
      run('callouts', () => void ok++);
    }
    expect(ok).toBe(5);
    expect(seen).toEqual(['audio']);
  });
});
