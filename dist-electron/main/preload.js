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
    transcribeAudio: (payload) => ipcRenderer.invoke('jb:llm:transcribe', payload),
    speakNative: (text, rate) => ipcRenderer.invoke('jb:speech:speak', text, rate),
    stopNativeSpeech: () => ipcRenderer.send('jb:speech:stop'),
    startNativeDictation: () => ipcRenderer.invoke('jb:speech:dictate-start'),
    stopNativeDictation: () => ipcRenderer.send('jb:speech:dictate-stop'),
    setNativeWakeWord: (enabled, wakeWord) => ipcRenderer.invoke('jb:speech:wake-set', enabled, wakeWord),
    updateAuraState: (state, caption) => ipcRenderer.send('jb:aura:state', state, caption),
    setFabVisible: (visible) => ipcRenderer.send('jb:fab:visible', visible),
    sendFabState: (state) => ipcRenderer.send('jb:fab:state', state),
    resizeFabWindow: (expanded) => ipcRenderer.send('jb:fab:resize', expanded),
    moveFabWindow: (dx, dy) => ipcRenderer.send('jb:fab:move', dx, dy),
    sendFabAction: (action, payload) => ipcRenderer.send('jb:fab:action', action, payload),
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
    onNativeSpeechEvent: (cb) => {
        ipcRenderer.on('jb:speech:event', (_e, ev) => {
            if (ev && typeof ev === 'object')
                cb(ev);
        });
    },
    onNativeWake: (cb) => {
        ipcRenderer.on('jb:speech:wake', () => cb());
    },
    onFabState: (cb) => {
        ipcRenderer.on('jb:fab:state', (_e, state) => cb(state));
    },
    onFabAction: (cb) => {
        ipcRenderer.on('jb:fab:action', (_e, action, payload) => cb(String(action || ''), payload));
    },
});
