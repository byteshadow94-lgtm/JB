import * as fs from 'fs';
import * as path from 'path';
import type { AgentMessage, MemoryEntry, ReminderItem } from '../agent/types';

interface MemoryFileShape {
  memories: MemoryEntry[];
  reminders: ReminderItem[];
  conversations: AgentMessage[];
}

export class MemoryStore {
  private readonly filePath: string;
  private data: MemoryFileShape = {
    memories: [],
    reminders: [],
    conversations: [],
  };

  constructor(userDataDir: string) {
    this.filePath = path.join(userDataDir, 'jb-memory.json');
    this.load();
  }

  private load(): void {
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<MemoryFileShape>;
        this.data = {
          memories: Array.isArray(parsed.memories) ? parsed.memories : [],
          reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
          conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
        };
      }
    } catch {
      this.data = { memories: [], reminders: [], conversations: [] };
    }
  }

  private persist(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const temp = `${this.filePath}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(this.data, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(temp, this.filePath);
  }

  getAll(): MemoryFileShape {
    return this.data;
  }

  saveMemory(entry: Omit<MemoryEntry, 'id' | 'updatedAt'>): MemoryEntry {
    const existing = this.data.memories.find((m) => m.key.toLowerCase() === entry.key.toLowerCase());
    if (existing) {
      existing.value = entry.value;
      existing.category = entry.category;
      existing.updatedAt = Date.now();
      this.persist();
      return existing;
    }
    const created: MemoryEntry = {
      id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...entry,
      updatedAt: Date.now(),
    };
    this.data.memories.unshift(created);
    this.persist();
    return created;
  }

  deleteMemory(id: string): void {
    this.data.memories = this.data.memories.filter((m) => m.id !== id);
    this.persist();
  }

  saveReminders(reminders: ReminderItem[]): void {
    this.data.reminders = reminders;
    this.persist();
  }

  saveConversations(messages: AgentMessage[]): void {
    // Strip large base64 screenshots before saving history to disk
    this.data.conversations = messages.slice(-120).map((m) => ({
      ...m,
      images: undefined,
    }));
    this.persist();
  }
}
