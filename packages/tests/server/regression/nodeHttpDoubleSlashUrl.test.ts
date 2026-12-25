import http from 'node:http';
import { testServerAndClientResource } from '@trpc/client/__tests__/testClientResource';
import { initTRPC } from '@trpc/server';

const t = initTRPC.create();

function get(opts: { origin: URL; path: string }) {
  return new Promise<number>((resolve, reject) => {
    const { hostname, port } = opts.origin;
    http
      .get({ hostname, port, path: opts.path }, (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode ?? 0));
      })
      .on('error', reject);
  });
}

// `new URL('//other.example/hello', base)` reads `other.example` as the
// host, because a path that starts with `//` looks like a URL without a scheme
test('a request path that starts with // is a path, not another host', async () => {
  const hello = vi.fn(() => 'hello');
  const urls: (string | undefined)[] = [];
  const router = t.router({
    hello: t.procedure.query(hello),
  });
  await using ctx = testServerAndClientResource(router, {
    server: {
      createContext(opts) {
        urls.push(opts.info.url?.href);
        return {};
      },
    },
  });

  const origin = new URL(ctx.httpUrl);
  const status = await get({ origin, path: '//other.example/hello' });

  // there is no procedure at `/other.example/hello`
  expect(status).toBe(404);
  expect(hello).not.toHaveBeenCalled();
  expect(urls).toEqual([`${origin.origin}//other.example/hello`]);

  // an ordinary path is unchanged
  expect(await get({ origin, path: '/hello' })).toBe(200);
  expect(urls[1]).toBe(`${origin.origin}/hello`);
});
