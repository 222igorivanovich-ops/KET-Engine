export type AiHandler = (tool: string, args: Record<string, unknown>) => Promise<unknown> | unknown;
export function connectAiBridge(handle: AiHandler): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let token = '';
  const poll = async () => {
    if (stopped) return;
    try {
      if (!token) {
        const session = await fetch('/__ket_ai__/session');
        if (!session.ok || !session.headers.get('content-type')?.includes('json')) return;
        token = (await session.json()).token;
      }
      const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
      const response = await fetch('/__ket_ai__/next', { headers });
      if (!response.ok) { token = ''; return; }
      const job = await response.json();
      if (job && !stopped) {
        let result: unknown, error: string | undefined;
        try { result = await handle(job.tool, job.args); } catch (e) { error = String(e); }
        await fetch('/__ket_ai__/result', { method: 'POST', headers, body: JSON.stringify({ id: job.id, result, error }) });
      }
    } catch { token = ''; }
    finally { if (!stopped) timer = setTimeout(poll, 250); }
  };
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') void poll();
  return () => { stopped = true; if (timer) clearTimeout(timer); };
}
