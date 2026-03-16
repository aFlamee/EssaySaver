import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";

import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";

import type {
  AppLocale,
  AuthSession,
  BackupPolicy,
  Project,
  Snapshot,
  ThemeSettings,
} from "@essaysaver/contracts";
import {
  defaultBackupPolicy,
  defaultThemeSettings,
  normalizeBackupPolicy,
  normalizeThemeSettings,
} from "@essaysaver/domain";

const require = createRequire(import.meta.url);

export class SqliteAppStore {
  private database: Database | null = null;
  private sql: SqlJsStatic | null = null;

  constructor(
    private readonly dbPath: string,
    private readonly wasmPath?: string,
  ) {}

  async initialize(): Promise<void> {
    this.sql = await initSqlJs({
      locateFile: () => this.wasmPath ?? require.resolve("sql.js/dist/sql-wasm.wasm"),
    });

    const dbBuffer = await readOptionalFile(this.dbPath);
    this.database = dbBuffer ? new this.sql.Database(dbBuffer) : new this.sql.Database();

    this.database.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        slug TEXT NOT NULL,
        root_path TEXT NOT NULL,
        remote_url TEXT NOT NULL,
        visibility TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        last_snapshot_at TEXT
      );

      CREATE TABLE IF NOT EXISTS snapshots (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        message TEXT NOT NULL,
        commit_hash TEXT NOT NULL,
        created_at TEXT NOT NULL,
        push_state TEXT NOT NULL
      );
    `);

    if (!(await this.getAuthSession())) {
      await this.setSetting("authSession", JSON.stringify(null));
    }

    if (!(await this.getSetting("backupPolicy"))) {
      await this.saveBackupPolicy(defaultBackupPolicy);
    }

    if (!(await this.getSetting("themeSettings"))) {
      await this.saveThemeSettings(defaultThemeSettings);
    }
  }

  async listProjects(): Promise<Project[]> {
    return this.queryProjects(`SELECT * FROM projects ORDER BY updated_at DESC`);
  }

  async getProject(projectId: string): Promise<Project | null> {
    return this.queryProjects(`SELECT * FROM projects WHERE id = ?`, [projectId])[0] ?? null;
  }

  async saveProject(project: Project): Promise<void> {
    this.getDb().run(
      `
      INSERT INTO projects (id, name, slug, root_path, remote_url, visibility, status, created_at, updated_at, last_snapshot_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        slug = excluded.slug,
        root_path = excluded.root_path,
        remote_url = excluded.remote_url,
        visibility = excluded.visibility,
        status = excluded.status,
        created_at = excluded.created_at,
        updated_at = excluded.updated_at,
        last_snapshot_at = excluded.last_snapshot_at
    `,
      [
        project.id,
        project.name,
        project.slug,
        project.rootPath,
        project.remoteUrl,
        project.visibility,
        project.status,
        project.createdAt,
        project.updatedAt,
        project.lastSnapshotAt,
      ],
    );
    await this.flush();
  }

  async deleteProject(projectId: string): Promise<void> {
    this.getDb().run(`DELETE FROM projects WHERE id = ?`, [projectId]);
    await this.flush();
  }

  async listSnapshots(projectId?: string): Promise<Snapshot[]> {
    const db = this.getDb();
    const statement = projectId
      ? db.prepare(`SELECT * FROM snapshots WHERE project_id = ? ORDER BY created_at DESC`)
      : db.prepare(`SELECT * FROM snapshots ORDER BY created_at DESC`);

    if (projectId) {
      statement.bind([projectId]);
    }

    const snapshots: Snapshot[] = [];
    while (statement.step()) {
      const row = statement.getAsObject() as Record<string, unknown>;
      snapshots.push({
        id: String(row.id),
        projectId: String(row.project_id),
        kind: row.kind as Snapshot["kind"],
        message: String(row.message),
        commitHash: String(row.commit_hash),
        createdAt: String(row.created_at),
        pushState: row.push_state as Snapshot["pushState"],
      });
    }

    statement.free();
    return snapshots;
  }

  async getSnapshot(snapshotId: string): Promise<Snapshot | null> {
    return (await this.listSnapshots()).find((snapshot) => snapshot.id === snapshotId) ?? null;
  }

  async saveSnapshot(snapshot: Snapshot): Promise<void> {
    this.getDb().run(
      `
      INSERT INTO snapshots (id, project_id, kind, message, commit_hash, created_at, push_state)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        project_id = excluded.project_id,
        kind = excluded.kind,
        message = excluded.message,
        commit_hash = excluded.commit_hash,
        created_at = excluded.created_at,
        push_state = excluded.push_state
    `,
      [
        snapshot.id,
        snapshot.projectId,
        snapshot.kind,
        snapshot.message,
        snapshot.commitHash,
        snapshot.createdAt,
        snapshot.pushState,
      ],
    );
    await this.flush();
  }

  async deleteSnapshotsForProject(projectId: string): Promise<void> {
    this.getDb().run(`DELETE FROM snapshots WHERE project_id = ?`, [projectId]);
    await this.flush();
  }

  async getAuthSession(): Promise<AuthSession | null> {
    const raw = await this.getSetting("authSession");
    return raw ? (JSON.parse(raw) as AuthSession | null) : null;
  }

  async getLocale(): Promise<AppLocale | null> {
    const raw = await this.getSetting("locale");
    if (raw !== "de" && raw !== "en") {
      return null;
    }

    return raw;
  }

  async saveLocale(locale: AppLocale): Promise<void> {
    await this.setSetting("locale", locale);
  }

  async saveAuthSession(authSession: AuthSession | null): Promise<void> {
    await this.setSetting("authSession", JSON.stringify(authSession));
  }

  async getBackupPolicy(): Promise<BackupPolicy> {
    const raw = await this.getSetting("backupPolicy");
    return raw
      ? normalizeBackupPolicy(JSON.parse(raw) as Partial<BackupPolicy>)
      : defaultBackupPolicy;
  }

  async saveBackupPolicy(policy: BackupPolicy): Promise<void> {
    await this.setSetting("backupPolicy", JSON.stringify(normalizeBackupPolicy(policy)));
  }

  async getThemeSettings(): Promise<ThemeSettings> {
    const raw = await this.getSetting("themeSettings");
    return raw
      ? normalizeThemeSettings(JSON.parse(raw) as Partial<ThemeSettings>)
      : defaultThemeSettings;
  }

  async saveThemeSettings(themeSettings: ThemeSettings): Promise<void> {
    await this.setSetting("themeSettings", JSON.stringify(normalizeThemeSettings(themeSettings)));
  }

  async resetAppData(): Promise<void> {
    const db = this.getDb();
    db.run(`DELETE FROM snapshots`);
    db.run(`DELETE FROM projects`);
    db.run(`DELETE FROM settings`);
    await this.flush();
    await this.setSetting("authSession", JSON.stringify(null));
    await this.saveBackupPolicy(defaultBackupPolicy);
    await this.saveThemeSettings(defaultThemeSettings);
  }

  private async getSetting(key: string): Promise<string | null> {
    const statement = this.getDb().prepare(`SELECT value FROM settings WHERE key = ? LIMIT 1`);
    statement.bind([key]);
    const result = statement.step() ? (statement.getAsObject().value as string) : null;
    statement.free();
    return result;
  }

  private async setSetting(key: string, value: string): Promise<void> {
    this.getDb().run(
      `
      INSERT INTO settings (key, value)
      VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `,
      [key, value],
    );
    await this.flush();
  }

  private queryProjects(sql: string, params: string[] = []): Project[] {
    const statement = this.getDb().prepare(sql);
    if (params.length > 0) {
      statement.bind(params);
    }

    const projects: Project[] = [];
    while (statement.step()) {
      const row = statement.getAsObject() as Record<string, unknown>;
      projects.push({
        id: String(row.id),
        name: String(row.name),
        slug: String(row.slug),
        rootPath: String(row.root_path),
        remoteUrl: String(row.remote_url),
        visibility: "private",
        status: row.status as Project["status"],
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
        lastSnapshotAt: row.last_snapshot_at ? String(row.last_snapshot_at) : null,
        syncState: "idle",
      });
    }

    statement.free();
    return projects;
  }

  private getDb(): Database {
    if (!this.database) {
      throw new Error("The app store has not been initialized.");
    }

    return this.database;
  }

  private async flush(): Promise<void> {
    const db = this.getDb();
    const bytes = db.export();
    await fs.mkdir(path.dirname(this.dbPath), { recursive: true });
    await fs.writeFile(this.dbPath, Buffer.from(bytes));
  }
}

async function readOptionalFile(filePath: string): Promise<Uint8Array | null> {
  try {
    return await fs.readFile(filePath);
  } catch {
    return null;
  }
}
