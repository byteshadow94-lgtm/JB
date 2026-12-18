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
exports.ConfigStore = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
class ConfigStore {
    filePath;
    safeStorage;
    constructor(userDataDir, safeStorage) {
        this.filePath = path.join(userDataDir, 'jb-config.json');
        this.safeStorage = safeStorage;
    }
    load() {
        try {
            if (!fs.existsSync(this.filePath))
                return null;
            const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
            const enc = raw.settings.provider.apiKeyEncrypted;
            let apiKey = '';
            if (enc && this.safeStorage?.isEncryptionAvailable()) {
                apiKey = this.safeStorage.decryptString(Buffer.from(enc, 'base64'));
            }
            else if (raw.settings.provider.apiKeyPlainFallback) {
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
        }
        catch {
            return null;
        }
    }
    save(settings) {
        const dir = path.dirname(this.filePath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        const canEncrypt = Boolean(this.safeStorage?.isEncryptionAvailable());
        const { apiKey, ...restProvider } = settings.provider;
        const payload = {
            version: 1,
            settings: {
                ...settings,
                provider: {
                    ...restProvider,
                    ...(canEncrypt && apiKey
                        ? { apiKeyEncrypted: this.safeStorage.encryptString(apiKey).toString('base64') }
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
exports.ConfigStore = ConfigStore;
