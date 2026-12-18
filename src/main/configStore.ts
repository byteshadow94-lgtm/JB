import * as fs from 'fs';
import * as path from 'path';
import type { JBSettings } from '../agent/types';

interface ElectronSafeStorage {
  isEncryptionAvailable: () => boolean;
  encryptString: (plain: string) => Buffer;
  decryptString: (encrypted: Buffer) => string;
}

interface StoredConfigFile {
  version: number;
  settings: Omit<JBSettings, 'provider'> & {
    provider: Omit<JBSettings['provider'], 'apiKey'> & {
      apiKeyEncrypted?: string;
      apiKeyPlainFallback?: string;
    };
  };
}

export class ConfigStore {
  private readonly filePath: string;
  private readonly safeStorage?: ElectronSafeStorage;

  constructor(userDataDir: string, safeStorage?: ElectronSafeStorage) {
    this.filePath = path.join(userDataDir, 'jb-config.json');
    this.safeStorage = safeStorage;
  }

  load(): JBSettings | null {
    try {
      if (!fs.existsSync(this.filePath)) return null;
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as StoredConfigFile;
      const enc = raw.settings.provider.apiKeyEncrypted;
      let apiKey = '';
      if (enc && this.safeStorage?.isEncryptionAvailable()) {
        apiKey = this.safeStorage.decryptString(Buffer.from(enc, 'base64'));
      } else if (raw.settings.provider.apiKeyPlainFallback) {
        apiKey = Buffer.from(raw.settings.provider.apiKeyPlainFallback, 'base64').toString('utf8');
      }
      return {
        ...raw.settings,
        provider: {
          providerName: raw.settings.provider.providerName,
          preset: raw.settings.provider.preset,
          format: raw.settings.provider.format,
          baseUrl: raw.settings.provider.baseUrl,
          model: raw.settings.provider.model,
          supportsVision: raw.settings.provider.supportsVision,
          apiKey,
        },
      };
    } catch {
      return null;
    }
  }

  save(settings: JBSettings): { encrypted: boolean } {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const canEncrypt = Boolean(this.safeStorage?.isEncryptionAvailable());
    const { apiKey, ...restProvider } = settings.provider;

    const payload: StoredConfigFile = {
      version: 1,
      settings: {
        ...settings,
        provider: {
          ...restProvider,
          ...(canEncrypt && apiKey
            ? { apiKeyEncrypted: this.safeStorage!.encryptString(apiKey).toString('base64') }
            : apiKey
              ? { apiKeyPlainFallback: Buffer.from(apiKey, 'utf8').toString('base64') }
              : {}),
        },
      },
    };

    const tempPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tempPath, this.filePath);
    return { encrypted: canEncrypt };
  }
}
