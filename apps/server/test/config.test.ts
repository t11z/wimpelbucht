import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.ts';

const at = (PUBLIC_URL: string, more: Record<string, string> = {}) => loadConfig({ PUBLIC_URL, ...more });

describe('the address of the server', () => {
  it('needs https, except within the own home', () => {
    for (const home of [
      'localhost',
      '192.168.1.20:8080',
      '10.0.0.4',
      '172.20.1.1',
      'bucht',
      'bucht.local',
      'pi.fritz.box',
    ])
      expect(at(`http://${home}`).secure, home).toBe(false);
    for (const outside of ['bucht.example', '172.32.0.1', '8.8.8.8'])
      expect(() => at(`http://${outside}`), outside).toThrow('https');
    expect(at('https://bucht.example').origin).toBe('https://bucht.example');
  });
  it('has no path, and has to be there', () => {
    expect(() => loadConfig({})).toThrow('PUBLIC_URL is not set');
    expect(() => at('https://bucht.example/spiel')).toThrow('path');
    expect(() => at('bucht.example')).toThrow('PUBLIC_URL');
  });
  it('says whether there is a proxy whose word counts, unless somebody knows better', () => {
    expect(at('https://bucht.example').trustProxy).toBe(true);
    expect(at('http://192.168.1.20:8080').trustProxy).toBe(false);
    // A compose file hands on an empty text for whatever is not set.
    expect(at('https://bucht.example', { TRUST_PROXY: '' }).trustProxy).toBe(true);
    expect(at('https://bucht.example', { TRUST_PROXY: 'false' }).trustProxy).toBe(false);
    expect(at('http://bucht.local', { TRUST_PROXY: 'true' }).trustProxy).toBe(true);
  });
});
