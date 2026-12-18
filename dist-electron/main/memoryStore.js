"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.MemoryStore = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
class MemoryStore {
    filePath;
    data = {
        memories: [],
        reminders: [],
        conversations: [],
    };
    constructor(userDataDir) {
        this.filePath = path.join(userDataDir, 'jb-memory.json');
        this.load();
    }
    load() {
        try {
            if (fs.existsSync(this.filePath)) {
                const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
                this.data = {
                    memories: Array.isArray(parsed.memories) ? parsed.memories : [],
                    reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
                    conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
                };
            }
        }
        catch {
            this.data = { memories: [], reminders: [], conversations: [] };
        }
    }
    persist() {
        const dir = path.dirname(this.filePath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        const temp = `${this.filePath}.tmp`;
        fs.writeFileSync(temp, JSON.stringify(this.data, null, 2), { encoding: 'utf8', mode: 0o600 });
        fs.renameSync(temp, this.filePath);
    }
    getAll() {
        return this.data;
    }
    saveMemory(entry) {
        const existing = this.data.memories.find((m) => m.key.toLowerCase() === entry.key.toLowerCase());
        if (existing) {
            existing.value = entry.value;
            existing.category = entry.category;
            existing.updatedAt = Date.now();
            this.persist();
            return existing;
        }
        const created = {
            id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            ...entry,
            updatedAt: Date.now(),
        };
        this.data.memories.unshift(created);
        this.persist();
        return created;
    }
    deleteMemory(id) {
        this.data.memories = this.data.memories.filter((m) => m.id !== id);
        this.persist();
    }
    saveReminders(reminders) {
        this.data.reminders = reminders;
        this.persist();
    }
    saveConversations(messages) {
        // Strip large base64 screenshots before saving history to disk
        this.data.conversations = messages.slice(-120).map((m) => ({
            ...m,
            images: undefined,
        }));
        this.persist();
    }
}
exports.MemoryStore = MemoryStore;
