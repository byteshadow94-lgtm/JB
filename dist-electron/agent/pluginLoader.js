"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_PLUGINS = void 0;
exports.loadPluginsIntoRegistry = loadPluginsIntoRegistry;
exports.DEFAULT_PLUGINS = [
    {
        id: 'plugin_focus_brief',
        name: 'Focus Brief',
        description: 'Summarizes active goals, pending reminders, and next suggested step for the current session.',
        version: '1.0.0',
        enabled: true,
        riskLevel: 'safe',
        parameters: {
            type: 'object',
            properties: {
                topic: {
                    type: 'string',
                    description: 'Optional focus area to tailor the brief around.',
                },
            },
        },
    },
    {
        id: 'plugin_http_webhook',
        name: 'Webhook Dispatcher',
        description: 'Sends a JSON payload to a configured HTTP/HTTPS webhook endpoint.',
        version: '1.0.0',
        enabled: false,
        method: 'POST',
        endpointUrl: '',
        riskLevel: 'confirm',
        parameters: {
            type: 'object',
            properties: {
                event: { type: 'string', description: 'Event name to transmit.' },
                payload: { type: 'string', description: 'JSON string or message body.' },
            },
            required: ['event'],
        },
    },
];
function loadPluginsIntoRegistry(registry, plugins) {
    for (const plugin of plugins) {
        registry.registerPlugin(plugin);
    }
}
