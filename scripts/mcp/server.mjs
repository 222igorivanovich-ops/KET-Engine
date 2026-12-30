import { createInterface } from 'node:readline';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const getToken = async () => process.env.KET_MCP_TOKEN || (await readFile(resolve(process.env.KET_PROJECT_DIR || '.', '.ket-ai-token'), 'utf8')).trim();
const url = process.env.KET_MCP_URL || 'http://127.0.0.1:5173';
const schema = (properties = {}, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const string = { type: 'string' }, number = { type: 'number' };
const tools = [
  { name: 'project_inspect', description: 'Inspect the open project and scene', inputSchema: schema() },
  { name: 'node_create', description: 'Create a 2D node', inputSchema: schema({ type: string, name: string, parentId: string, x: number, y: number }) },
  { name: 'node_update', description: 'Update a 2D node', inputSchema: schema({ id: string, name: string, visible: { type: 'boolean' }, position: schema({ x: number, y: number }) }, ['id']) },
  { name: 'scene_create', description: 'Create an empty scene resource', inputSchema: schema({ path: string, name: string }, ['path']) },
  { name: 'script_write', description: 'Create a JavaScript resource', inputSchema: schema({ path: string, content: string }, ['path','content']) },
  { name: 'spatial_update', description: 'Update a 3D object transform', inputSchema: schema({
    id: string, name: string, visible: { type: 'boolean' },
    position: schema({ x: number, y: number, z: number }),
    rotation: schema({ x: number, y: number, z: number }),
    scale: schema({ x: number, y: number, z: number }),
  }, ['id']) },
  { name: 'spatial_create', description: 'Create a 3D object', inputSchema: schema({ kind: { type: 'string', enum: ['box','sphere','plane','cylinder','torus','light','camera','model'] }, name: string, x: number, y: number, z: number }, ['kind']) },
  ...['scene_save','editor_undo','game_run','game_stop'].map(name => ({ name, description: name.replaceAll('_', ' '), inputSchema: schema() })),
];
const send = obj => process.stdout.write(JSON.stringify(obj) + '\n');
async function handle(message) {
  if (message.id === undefined) return;
  let result;
  try {
    switch (message.method) {
      case 'initialize': result = { protocolVersion: message.params?.protocolVersion || '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'ket-engine', version: '3.0.0' } }; break;
      case 'ping': result = {}; break;
      case 'tools/list': result = { tools }; break;
      case 'tools/call': {
        const { name, arguments: args = {} } = message.params;
        if (!tools.some(t => t.name === name)) throw new Error('Unknown tool');
        try {
          const response = await fetch(url + '/__ket_ai__/call', { method: 'POST',
            headers: { Authorization: 'Bearer ' + await getToken(), 'Content-Type': 'application/json' },
            body: JSON.stringify({ tool: name, args }) });
          const body = await response.json();
          if (!response.ok) throw new Error(body.error);
          result = { content: [{ type: 'text', text: JSON.stringify(body) }] };
        } catch (error) { result = { isError: true, content: [{ type: 'text', text: String(error) }] }; }
        break;
      }
      default: send({ jsonrpc: '2.0', id: message.id, error: { code: -32601, message: 'Method not found' } }); return;
    }
    send({ jsonrpc: '2.0', id: message.id, result });
  } catch (error) { send({ jsonrpc: '2.0', id: message.id, error: { code: -32603, message: String(error) } }); }
}
for await (const line of createInterface({ input: process.stdin })) {
  try { void handle(JSON.parse(line)); } catch { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
}
