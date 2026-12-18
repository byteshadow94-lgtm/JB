import type {
  PluginDefinition,
  ToolDefinition,
  ToolExecutionContext,
  ToolResult,
} from './types';

export class ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition>();

  register(tool: ToolDefinition): void {
    this.tools.set(tool.name, tool);
  }

  registerMany(list: ToolDefinition[]): void {
    for (const tool of list) {
      this.register(tool);
    }
  }

  unregister(name: string): void {
    this.tools.delete(name);
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  list(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  listForPlatform(platform: 'electron' | 'web'): ToolDefinition[] {
    if (platform === 'electron') return this.list();
    return this.list();
  }

  registerPlugin(plugin: PluginDefinition): void {
    if (!plugin.enabled) {
      this.unregister(plugin.id);
      return;
    }
    this.register({
      name: plugin.id.replace(/[^a-zA-Z0-9_]/g, '_'),
      description: `${plugin.name}: ${plugin.description}`,
      category: 'plugin',
      riskLevel: plugin.riskLevel,
      parameters: plugin.parameters,
      execute: async (args: Record<string, unknown>, ctx: ToolExecutionContext): Promise<ToolResult> => {
        if (!plugin.endpointUrl) {
          return {
            ok: true,
            summary: `Plugin "${plugin.name}" invoked with ${Object.keys(args).length} parameter(s).`,
            data: { args, plugin: plugin.name },
            simulated: true,
          };
        }
        try {
          const url = new URL(plugin.endpointUrl);
          if (url.protocol !== 'https:' && url.protocol !== 'http:') {
            throw new Error('Only HTTP/HTTPS plugin endpoints are permitted.');
          }
          const method = plugin.method ?? 'POST';
          const res = await fetch(url.toString(), {
            method,
            headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
            body: method === 'POST' ? JSON.stringify(args) : undefined,
            signal: ctx.signal,
          });
          const text = await res.text();
          return {
            ok: res.ok,
            summary: res.ok
              ? `Plugin "${plugin.name}" returned HTTP ${res.status}.`
              : `Plugin "${plugin.name}" failed with HTTP ${res.status}.`,
            data: text.slice(0, 4000),
          };
        } catch (err) {
          return {
            ok: false,
            summary: `Plugin "${plugin.name}" failed.`,
            error: err instanceof Error ? err.message : String(err),
          };
        }
      },
    });
  }

  async execute(
    name: string,
    args: Record<string, unknown>,
    ctx: ToolExecutionContext
  ): Promise<ToolResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      return {
        ok: false,
        summary: `Unknown tool "${name}".`,
        error: `Tool "${name}" is not registered.`,
      };
    }

    if (ctx.signal.aborted) {
      return {
        ok: false,
        summary: `Execution of "${name}" aborted.`,
        error: 'ABORTED',
      };
    }

    try {
      return await tool.execute(args, ctx);
    } catch (err) {
      return {
        ok: false,
        summary: `Tool "${name}" threw an error.`,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
