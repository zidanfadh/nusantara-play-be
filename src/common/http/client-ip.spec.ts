import {
  CLIENT_IP_HEADER,
  PROXY_SECRET_HEADER,
  clientIpMiddleware,
  clientIpOf,
  normalizeIp,
  parseProxySecret,
  resolveClientIp,
  secretMatches,
} from './client-ip';

const SECRET = 's'.repeat(40);

function req(headers: Record<string, string | string[]>, ip = '10.0.0.9') {
  return { headers: { ...headers }, ip } as never;
}

describe('client IP behind Vercel (Phase 31)', () => {
  describe('resolveClientIp', () => {
    it('uses x-np-client-ip when the secret matches', () => {
      expect(
        resolveClientIp(
          req({
            [CLIENT_IP_HEADER]: '203.0.113.7',
            [PROXY_SECRET_HEADER]: SECRET,
          }),
          SECRET,
        ),
      ).toBe('203.0.113.7');
    });

    it('ignores x-np-client-ip without the secret (spoofing)', () => {
      expect(
        resolveClientIp(req({ [CLIENT_IP_HEADER]: '203.0.113.7' }), SECRET),
      ).toBe('10.0.0.9');
    });

    it('ignores x-np-client-ip with a wrong secret', () => {
      for (const wrong of [
        'wrong',
        SECRET.slice(1),
        `${SECRET}x`,
        SECRET.toUpperCase(),
        '',
      ]) {
        expect(
          resolveClientIp(
            req({
              [CLIENT_IP_HEADER]: '203.0.113.7',
              [PROXY_SECRET_HEADER]: wrong,
            }),
            SECRET,
          ),
        ).toBe('10.0.0.9');
      }
    });

    it('ignores everything when the server has no secret', () => {
      expect(
        resolveClientIp(
          req({
            [CLIENT_IP_HEADER]: '203.0.113.7',
            [PROXY_SECRET_HEADER]: SECRET,
          }),
          null,
        ),
      ).toBe('10.0.0.9');
    });

    it('ignores duplicated headers and invalid addresses', () => {
      const cases: Record<string, string | string[]>[] = [
        {
          [CLIENT_IP_HEADER]: ['203.0.113.7', '1.1.1.1'],
          [PROXY_SECRET_HEADER]: SECRET,
        },
        {
          [CLIENT_IP_HEADER]: '203.0.113.7',
          [PROXY_SECRET_HEADER]: [SECRET, SECRET],
        },
        {
          [CLIENT_IP_HEADER]: '203.0.113.7, 10.0.0.1',
          [PROXY_SECRET_HEADER]: SECRET,
        },
        { [CLIENT_IP_HEADER]: 'evil', [PROXY_SECRET_HEADER]: SECRET },
        { [CLIENT_IP_HEADER]: '203.0.113.7:80', [PROXY_SECRET_HEADER]: SECRET },
        { [PROXY_SECRET_HEADER]: SECRET },
      ];
      for (const headers of cases) {
        expect(resolveClientIp(req(headers), SECRET)).toBe('10.0.0.9');
      }
    });

    it('returns null when nothing is known', () => {
      expect(resolveClientIp(req({}, ''), SECRET)).toBeNull();
    });
  });

  describe('helpers', () => {
    it('secretMatches compares exactly', () => {
      expect(secretMatches(SECRET, SECRET)).toBe(true);
      expect(secretMatches('a', 'b')).toBe(false);
      expect(secretMatches('', SECRET)).toBe(false);
    });

    it('parseProxySecret ignores empty and short secrets', () => {
      expect(parseProxySecret(undefined)).toBeNull();
      expect(parseProxySecret('   ')).toBeNull();
      expect(parseProxySecret('x'.repeat(31))).toBeNull();
      expect(parseProxySecret(` ${SECRET} `)).toBe(SECRET);
    });

    it('normalizeIp accepts plain v4/v6 only', () => {
      expect(normalizeIp('203.0.113.7')).toBe('203.0.113.7');
      expect(normalizeIp('2001:DB8::1')).toBe('2001:db8::1');
      expect(normalizeIp('fe80::1%eth0')).toBeNull();
      expect(normalizeIp('999.0.0.1')).toBeNull();
      expect(normalizeIp(null)).toBeNull();
    });
  });

  describe('clientIpMiddleware', () => {
    it('stores the resolved IP and removes both headers', () => {
      const r = req({
        [CLIENT_IP_HEADER]: '203.0.113.7',
        [PROXY_SECRET_HEADER]: SECRET,
        cookie: 'a=b',
      }) as unknown as { headers: Record<string, unknown> };
      const next = jest.fn();
      clientIpMiddleware(SECRET)(r as never, {} as never, next);
      expect(next).toHaveBeenCalledTimes(1);
      expect(r.headers[CLIENT_IP_HEADER]).toBeUndefined();
      expect(r.headers[PROXY_SECRET_HEADER]).toBeUndefined();
      expect(r.headers.cookie).toBe('a=b');
      expect(clientIpOf(r)).toBe('203.0.113.7');
    });

    it('removes forged headers too and keeps req.ip', () => {
      const r = req({ [CLIENT_IP_HEADER]: '203.0.113.7' }) as unknown as {
        headers: Record<string, unknown>;
      };
      clientIpMiddleware(SECRET)(r as never, {} as never, jest.fn());
      expect(r.headers[CLIENT_IP_HEADER]).toBeUndefined();
      expect(clientIpOf(r)).toBe('10.0.0.9');
    });

    it('clientIpOf falls back to req.ip without the middleware', () => {
      expect(clientIpOf({ ip: '10.1.1.1', headers: {} })).toBe('10.1.1.1');
      expect(
        clientIpOf({
          ip: '10.1.1.1',
          headers: { [CLIENT_IP_HEADER]: '1.2.3.4' },
        }),
      ).toBe('10.1.1.1');
      expect(clientIpOf(undefined)).toBeNull();
    });
  });
});
