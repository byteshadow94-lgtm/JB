"use strict";
// Secure preload bridge exposing typed IPC calls to the React renderer
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jbElectron', {
    isElectron: true,
    platform: process.platform,
    hasNativeWindowControls: process.platform === 'win32',
    loadConfig: () => ipcRenderer.invoke('jb:config:load'),
    saveConfig: (settings) => ipcRenderer.invoke('jb:config:save', settings),
    loadMemory: () => ipcRenderer.invoke('jb:memory:load'),
    saveMemory: (entry) => ipcRenderer.invoke('jb:memory:save', entry),
    deleteMemory: (id) => ipcRenderer.invoke('jb:memory:delete', id),
    saveReminders: (items) => ipcRenderer.invoke('jb:reminders:save', items),
    saveConversations: (messages) => ipcRenderer.invoke('jb:conversations:save', messages),
    getSystemStats: () => ipcRenderer.invoke('jb:system:stats'),
    executeTool: (toolName, args) => ipcRenderer.invoke('jb:tool:execute', toolName, args),
    llmTest: (config) => ipcRenderer.invoke('jb:llm:test', config),
    llmChat: (payload) => ipcRenderer.invoke('jb:llm:chat', payload),
    fetchWeather: (city) => ipcRenderer.invoke('jb:weather:fetch', city),
    webSearch: (query) => ipcRenderer.invoke('jb:web:search', query),
    webFetch: (url) => ipcRenderer.invoke('jb:web:fetch', url),
    fetchLayoutReference: (url, rightsConfirmed) => ipcRenderer.invoke('jb:dev:fetch-layout', url, rightsConfirmed),
    notify: (title, body) => ipcRenderer.invoke('jb:notify', title, body),
    setMiniMode: (enabled) => ipcRenderer.invoke('jb:window:mini', enabled),
    setMiniBounds: (expanded) => ipcRenderer.invoke('jb:window:mini-size', expanded),
    setAlwaysOnTop: (enabled) => ipcRenderer.invoke('jb:window:pin', enabled),
    setStartOnBoot: (enabled) => ipcRenderer.invoke('jb:system:autostart', enabled),
    setWindowSize: (payload) => ipcRenderer.invoke('jb:window:set-size', payload),
    setWindowOpacity: (opacity) => ipcRenderer.invoke('jb:window:opacity', opacity),
    setWindowZoom: (factor) => ipcRenderer.invoke('jb:window:zoom', factor),
    hideToTray: () => ipcRenderer.send('jb:window:hide'),
    quitApp: () => ipcRenderer.send('jb:app:quit'),
    summonWindow: () => ipcRenderer.send('jb:window:summon'),
    minimizeWindow: () => ipcRenderer.send('jb:window:minimize'),
    toggleMaximizeWindow: () => ipcRenderer.send('jb:window:maximize'),
    closeWindow: () => ipcRenderer.send('jb:window:hide'),
    onEmergencyStop: (cb) => {
        ipcRenderer.on('jb:hotkey:emergency-stop', () => cb());
    },
    onSummon: (cb) => {
        ipcRenderer.on('jb:hotkey:summon', () => cb());
    },
    onMiniToggle: (cb) => {
        ipcRenderer.on('jb:window:mini-toggle', (_e, enabled) => cb(Boolean(enabled)));
    },
    onMaximizedChange: (cb) => {
        ipcRenderer.on('jb:window:maximized', (_e, maximized) => cb(Boolean(maximized)));
    },
});
