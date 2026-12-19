import fs from "node:fs";
import path from "node:path";
import type { ChatMessageRecord, RoomRecord } from "./types";
import { normalizeRoomCode } from "./utils";

interface LocalDb {
  rooms: Record<string, RoomRecord>;
  chats: Record<string, ChatMessageRecord[]>;
}

export class StorageConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageConfigError";
  }
}

function getRedisConfig(): { url: string; token: string } | null {
  const url =
    process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token =
    process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    return { url: url.replace(/\/+$/, ""), token };
  }
  return null;
}

function ensureLocalStorageAllowed() {
  if (process.env.VERCEL === "1" && !getRedisConfig()) {
    throw new StorageConfigError(
      "Falta conectar una base de datos en Vercel (Upstash Redis / Vercel KV) para guardar salas y mensajes en producción."
    );
  }
}

async function redisCmd<T = unknown>(command: unknown[]): Promise<T> {
  const cfg = getRedisConfig();
  if (!cfg) {
    throw new StorageConfigError("Redis no configurado.");
  }
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  const payload = (await res.json().catch(() => null)) as {
    result?: T;
    error?: string;
  } | null;
  if (!res.ok || payload?.error) {
    throw new Error(payload?.error || `Error de almacenamiento (${res.status})`);
  }
  return payload?.result as T;
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "secret-santa.json");

let localQueue: Promise<unknown> = Promise.resolve();

function withLocalLock<T>(fn: () => Promise<T> | T): Promise<T> {
  const next = localQueue.then(fn, fn);
  localQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function readLocalDb(): LocalDb {
  if (!fs.existsSync(DB_FILE)) {
    return { rooms: {}, chats: {} };
  }
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalDb>;
    return {
      rooms: parsed.rooms ?? {},
      chats: parsed.chats ?? {},
    };
  } catch {
    return { rooms: {}, chats: {} };
  }
}

async function writeLocalDb(db: LocalDb) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const payload = JSON.stringify(db, null, 2);
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, payload, "utf8");

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      fs.renameSync(tmpFile, DB_FILE);
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code !== "EPERM" && code !== "EBUSY" && code !== "EACCES") {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 15 * (attempt + 1)));
    }
  }

  try {
    fs.writeFileSync(DB_FILE, payload, "utf8");
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

const roomKey = (code: string) => `ss:room:${normalizeRoomCode(code)}`;
const chatKey = (code: string, threadId: string) =>
  `ss:chat:${normalizeRoomCode(code)}:${threadId}`;

export function isStorageConfigured(): {
  mode: "redis" | "local" | "unconfigured";
} {
  if (getRedisConfig()) return { mode: "redis" };
  if (process.env.VERCEL === "1") return { mode: "unconfigured" };
  return { mode: "local" };
}

export async function getRoom(code: string): Promise<RoomRecord | null> {
  ensureLocalStorageAllowed();
  const norm = normalizeRoomCode(code);
  if (!norm) return null;

  if (getRedisConfig()) {
    const raw = await redisCmd<string | null>(["GET", roomKey(norm)]);
    if (!raw) return null;
    return JSON.parse(raw) as RoomRecord;
  }

  return withLocalLock(() => {
    const db = readLocalDb();
    return db.rooms[norm] ?? null;
  });
}

export async function createRoom(room: RoomRecord): Promise<RoomRecord> {
  ensureLocalStorageAllowed();
  const norm = normalizeRoomCode(room.code);
  const record: RoomRecord = { ...room, code: norm };

  if (getRedisConfig()) {
    const created = await redisCmd<string | null>([
      "SET",
      roomKey(norm),
      JSON.stringify(record),
      "NX",
    ]);
    if (created !== "OK") {
      throw new Error("ROOM_CODE_COLLISION");
    }
    return record;
  }

  return withLocalLock(async () => {
    const db = readLocalDb();
    if (db.rooms[norm]) {
      throw new Error("ROOM_CODE_COLLISION");
    }
    db.rooms[norm] = record;
    await writeLocalDb(db);
    return record;
  });
}

export async function updateRoom(
  code: string,
  mutator: (room: RoomRecord) => RoomRecord | Promise<RoomRecord>
): Promise<RoomRecord> {
  ensureLocalStorageAllowed();
  const norm = normalizeRoomCode(code);

  if (getRedisConfig()) {
    const current = await getRoom(norm);
    if (!current) {
      throw new Error("ROOM_NOT_FOUND");
    }
    const updated = await mutator(structuredClone(current));
    await redisCmd(["SET", roomKey(norm), JSON.stringify(updated)]);
    return updated;
  }

  return withLocalLock(async () => {
    const db = readLocalDb();
    const current = db.rooms[norm];
    if (!current) {
      throw new Error("ROOM_NOT_FOUND");
    }
    const updated = await mutator(structuredClone(current));
    db.rooms[norm] = updated;
    await writeLocalDb(db);
    return updated;
  });
}

export async function listChatMessages(
  code: string,
  threadId: string
): Promise<ChatMessageRecord[]> {
  ensureLocalStorageAllowed();
  const norm = normalizeRoomCode(code);

  if (getRedisConfig()) {
    const items = await redisCmd<string[]>(["LRANGE", chatKey(norm, threadId), 0, -1]);
    return (items ?? []).map((item) => JSON.parse(item) as ChatMessageRecord);
  }

  return withLocalLock(() => {
    const db = readLocalDb();
    return db.chats[`${norm}:${threadId}`] ?? [];
  });
}

export async function appendChatMessage(
  code: string,
  message: ChatMessageRecord
): Promise<ChatMessageRecord> {
  ensureLocalStorageAllowed();
  const norm = normalizeRoomCode(code);

  if (getRedisConfig()) {
    await redisCmd([
      "RPUSH",
      chatKey(norm, message.threadId),
      JSON.stringify(message),
    ]);
    return message;
  }

  return withLocalLock(async () => {
    const db = readLocalDb();
    const key = `${norm}:${message.threadId}`;
    const existing = db.chats[key] ?? [];
    db.chats[key] = [...existing, message];
    await writeLocalDb(db);
    return message;
  });
}
