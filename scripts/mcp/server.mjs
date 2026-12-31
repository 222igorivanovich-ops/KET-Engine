import { createInterface } from 'node:readline';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const getToken = async () =>
  process.env.KET_MCP_TOKEN ||
  (await readFile(resolve(process.env.KET_PROJECT_DIR || '.', '.ket-ai-token'), 'utf8')).trim();
const url = process.env.KET_MCP_URL || 'http://127.0.0.1:5173';

const schema = (properties = {}, required = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
});
const str = { type: 'string' };
const num = { type: 'number' };
const bool = { type: 'boolean' };

const tools = [
  {
    name: 'project_inspect',
    description: 'Inspect the open 2D project, active scene, nodes, and resource list',
    inputSchema: schema(),
  },
  {
    name: 'scene_create',
    description: 'Create and open a new empty 2D scene resource (.ketscene)',
    inputSchema: schema({ path: str, name: str }, ['path']),
  },
  {
    name: 'scene_open',
    description: 'Open an existing scene resource (.ketscene)',
    inputSchema: schema({ path: str }, ['path']),
  },
  {
    name: 'node_create',
    description: 'Create a 2D node (Node2D, Sprite2D, AnimatedSprite2D, Camera2D, TileMap, CharacterBody2D, RigidBody2D, StaticBody2D, Area2D, CollisionShape2D, Label, Button, Panel, AudioPlayer, Timer, Particles2D)',
    inputSchema: schema(
      { type: str, name: str, parentId: str, x: num, y: num, width: num, height: num, color: str, text: str, scriptPath: str, logicPath: str },
      ['type'],
    ),
  },
  {
    name: 'node_update',
    description: 'Update a 2D node transform, visibility, or properties',
    inputSchema: schema(
      {
        id: str,
        name: str,
        visible: bool,
        position: schema({ x: num, y: num }),
        scale: schema({ x: num, y: num }),
        rotation: num,
        props: { type: 'object' },
      },
      ['id'],
    ),
  },
  {
    name: 'node_delete',
    description: 'Delete a 2D node by id',
    inputSchema: schema({ id: str }, ['id']),
  },
  {
    name: 'script_write',
    description: 'Create or update a JavaScript gameplay script (.js)',
    inputSchema: schema({ path: str, content: str }, ['path', 'content']),
  },
  {
    name: 'logic_write',
    description: 'Create or update a Visual Logic graph (.ketlogic) JSON',
    inputSchema: schema({ path: str, content: str }, ['path', 'content']),
  },
  {
    name: 'animation_write',
    description: 'Create or update an Animation clip (.ketanim) JSON with tracks and keyframes',
    inputSchema: schema({ path: str, content: str }, ['path', 'content']),
  },
  ...['scene_save', 'editor_undo', 'editor_redo', 'game_run', 'game_stop'].map((name) => ({
    name,
    description: name.replaceAll('_', ' '),
    inputSchema: schema(),
  })),
];

const send = (obj) => process.stdout.write(JSON.stringify(obj) + '\n');

async function handle(message) {
  if (message.id === undefined) return;
  let result;
  try {
    switch (message.method) {
      case 'initialize':
        result = {
          protocolVersion: message.params?.protocolVersion || '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: { name: 'ket-engine-2d', version: '2.1.0.6' },
        };
        break;
      case 'ping':
        result = {};
        break;
      case 'tools/list':
        result = { tools };
        break;
      case 'tools/call': {
        const { name, arguments: args = {} } = message.params;
        if (!tools.some((t) => t.name === name)) throw new Error('Unknown tool');
        try {
          const response = await fetch(url + '/__ket_ai__/call', {
            method: 'POST',
            headers: {
              Authorization: 'Bearer ' + (await getToken()),
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ tool: name, args }),
          });
          const body = await response.json();
          if (!response.ok) throw new Error(body.error);
          result = { content: [{ type: 'text', text: JSON.stringify(body) }] };
        } catch (error) {
          result = { isError: true, content: [{ type: 'text', text: String(error) }] };
        }
        break;
      }
      default:
        send({ jsonrpc: '2.0', id: message.id, error: { code: -32601, message: 'Method not found' } });
        return;
    }
    send({ jsonrpc: '2.0', id: message.id, result });
  } catch (error) {
    send({ jsonrpc: '2.0', id: message.id, error: { code: -32603, message: String(error) } });
  }
}

for await (const line of createInterface({ input: process.stdin })) {
  try {
    void handle(JSON.parse(line));
  } catch {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }
}
