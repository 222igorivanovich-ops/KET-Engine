import type { Plugin, Connect } from 'vite';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';

interface Job { id: string; tool: string; args: Record<string, unknown>; resolve: (v: unknown) => void;
  reject: (e: Error) => void; timer: ReturnType<typeof setTimeout>; delivered: boolean }
export function ketAiPlugin(): Plugin {
  const token = randomBytes(32).toString('hex');
  const jobs = new Map<string, Job>();
  let sequence = 0;
  const reply = (res: ServerResponse, code: number, value: unknown) => {
    res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(value));
  };
  const read = async (req: IncomingMessage) => {
    let body = '';
    for await (const part of req) {
      body += String(part);
      if (body.length > 4_000_000) throw new Error('Request too large');
    }
    return JSON.parse(body || '{}') as Record<string, unknown>;
  };
  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    const path = req.url?.split('?')[0] ?? '';
    if (!path.startsWith('/__ket_ai__/')) return next();
    const host = req.headers.host ?? '';
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return reply(res, 403, { error: 'Local access only' });
    const origin = req.headers.origin;
    if (origin && origin !== 'http://' + host && origin !== 'https://' + host) return reply(res, 403, { error: 'Invalid origin' });
    if (path === '/__ket_ai__/session' && req.method === 'GET' && req.headers['sec-fetch-site'] === 'same-origin') {
      return reply(res, 200, { token });
    }
    const given = Buffer.from((req.headers.authorization ?? '').replace(/^Bearer /, ''));
    const expected = Buffer.from(token);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return reply(res, 401, { error: 'Unauthorized' });
    void (async () => {
      if (path === '/__ket_ai__/next' && req.method === 'GET') {
        const job = [...jobs.values()].find(j => !j.delivered);
        if (!job) return reply(res, 200, null);
        job.delivered = true;
        return reply(res, 200, { id: job.id, tool: job.tool, args: job.args });
      }
      const body = await read(req);
      if (path === '/__ket_ai__/call' && req.method === 'POST') {
        const id = String(++sequence);
        const result = await new Promise<unknown>((resolve, reject) => {
          const timer = setTimeout(() => { jobs.delete(id); reject(new Error('Editor not connected or timed out')); }, 15000);
          jobs.set(id, { id, tool: String(body.tool), args: (body.args ?? {}) as Record<string, unknown>, resolve, reject, timer, delivered: false });
        });
        return reply(res, 200, result);
      }
      if (path === '/__ket_ai__/result' && req.method === 'POST') {
        const job = jobs.get(String(body.id));
        if (!job) return reply(res, 404, { error: 'Unknown request' });
        clearTimeout(job.timer); jobs.delete(job.id);
        if (body.error) job.reject(new Error(String(body.error))); else job.resolve(body.result);
        return reply(res, 200, { ok: true });
      }
      reply(res, 404, { error: 'Not found' });
    })().catch(error => { if (!res.headersSent) reply(res, 400, { error: String(error.message ?? error) }); });
  };
  const setup = (server: { middlewares: Connect.Server }) => {
    writeFileSync('.ket-ai-token', token, { mode: 0o600 });
    server.middlewares.use(middleware);
  };
  return { name: 'ket-local-ai', configureServer: setup, configurePreviewServer: setup };
}
