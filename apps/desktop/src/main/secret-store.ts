import fs from "node:fs/promises";
import path from "node:path";

import { safeStorage } from "electron";

type SecretMap = Record<string, string>;

export class EncryptedSecretStore {
  constructor(private readonly filePath: string) {}

  async get(key: string): Promise<string | null> {
    const secrets = await this.readAll();
    return secrets[key] ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    const secrets = await this.readAll();
    secrets[key] = value;
    await this.writeAll(secrets);
  }

  async delete(key: string): Promise<void> {
    const secrets = await this.readAll();
    delete secrets[key];
    await this.writeAll(secrets);
  }

  async clear(): Promise<void> {
    await fs.rm(this.filePath, { force: true });
  }

  private async readAll(): Promise<SecretMap> {
    try {
      const encrypted = await fs.readFile(this.filePath);
      const raw = safeStorage.decryptString(encrypted);
      return JSON.parse(raw) as SecretMap;
    } catch {
      return {};
    }
  }

  private async writeAll(secrets: SecretMap): Promise<void> {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error("Secure secret storage is not available on this system.");
    }

    const payload = JSON.stringify(secrets);
    const encrypted = safeStorage.encryptString(payload);
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    await fs.writeFile(this.filePath, encrypted);
  }
}
