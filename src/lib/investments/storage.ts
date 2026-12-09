"use client";

import { InvestmentProject } from "@/types/investment";
import { buildBackupPayload } from "@/lib/investments/csv-parser";

const STORAGE_KEY = "capex_2027_projects_v1";
const META_KEY = "capex_2027_meta_v1";
const IDB_NAME = "capex_2027_local_db";
const IDB_STORE = "snapshots";
const IDB_RECORD_KEY = "active_portfolio";

export interface LocalStorageMeta {
  savedAt: string;
  source: "local-seed" | "backup-json" | "csv-import" | "manual-edit";
  projectCount: number;
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIndexedDbSnapshot(projects: InvestmentProject[]) {
  const db = await openDatabase();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(projects, IDB_RECORD_KEY);
  } catch {
    // Falha silenciosa em modo privado restrito
  } finally {
    db.close();
  }
}

async function readIndexedDbSnapshot(): Promise<InvestmentProject[] | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(IDB_RECORD_KEY);
      req.onsuccess = () => {
        db.close();
        resolve(Array.isArray(req.result) ? (req.result as InvestmentProject[]) : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function loadLocalProjects(): Promise<{
  projects: InvestmentProject[] | null;
  meta: LocalStorageMeta | null;
}> {
  if (typeof window === "undefined") {
    return { projects: null, meta: null };
  }

  let meta: LocalStorageMeta | null = null;
  try {
    const rawMeta = window.localStorage.getItem(META_KEY);
    if (rawMeta) meta = JSON.parse(rawMeta) as LocalStorageMeta;
  } catch {
    meta = null;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as InvestmentProject[];
      if (Array.isArray(parsed)) {
        return { projects: parsed, meta };
      }
    }
  } catch {
    // Tenta fallback via IndexedDB
  }

  const idbProjects = await readIndexedDbSnapshot();
  if (idbProjects && idbProjects.length > 0) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(idbProjects));
    } catch {
      // ignora erro de quota
    }
    return { projects: idbProjects, meta };
  }

  return { projects: null, meta: null };
}

export function saveLocalProjects(
  projects: InvestmentProject[],
  source: LocalStorageMeta["source"] = "manual-edit"
): LocalStorageMeta {
  const meta: LocalStorageMeta = {
    savedAt: new Date().toISOString(),
    source,
    projectCount: projects.length,
  };

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
      window.localStorage.setItem(META_KEY, JSON.stringify(meta));
    } catch {
      // Fallback garantido via IndexedDB
    }
    void writeIndexedDbSnapshot(projects);
  }

  return meta;
}

export function clearLocalProjects() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(META_KEY);
  } catch {
    // ignora
  }
  void writeIndexedDbSnapshot([]);
}

export function downloadBackupJson(projects: InvestmentProject[]) {
  const payload = buildBackupPayload(projects);
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `backup-investimentos-2027-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
