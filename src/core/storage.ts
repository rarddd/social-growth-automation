import { promises as fs } from 'fs';
import path from 'path';

const LOCK_TIMEOUT = 5000;
const locks = new Map<string, Promise<void>>();

async function acquireLock(filePath: string): Promise<() => void> {
  while (locks.has(filePath)) {
    await locks.get(filePath);
  }
  let release: () => void;
  const lockPromise = new Promise<void>(resolve => { release = resolve; });
  locks.set(filePath, lockPromise);
  return () => {
    locks.delete(filePath);
    release!();
  };
}

export async function readJSON<T>(filePath: string): Promise<T | null> {
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

export async function writeJSON<T>(filePath: string, data: T): Promise<void> {
  const release = await acquireLock(filePath);
  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(data, null, 2));
  } finally {
    release();
  }
}

export async function updateJSON<T>(
  filePath: string, 
  updater: (data: T | null) => T
): Promise<T> {
  const release = await acquireLock(filePath);
  try {
    const existing = await readJSON<T>(filePath);
    const updated = updater(existing);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(updated, null, 2));
    return updated;
  } finally {
    release();
  }
}

export async function deleteJSON(filePath: string): Promise<boolean> {
  try {
    await fs.unlink(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function backupJSON(filePath: string): Promise<void> {
  const content = await fs.readFile(filePath, 'utf-8');
  await fs.writeFile(`${filePath}.backup`, content);
}
