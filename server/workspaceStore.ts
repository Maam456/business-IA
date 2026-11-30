import fs from 'fs';
import path from 'path';

export interface StoredWorkspaceState {
  projects: Array<Record<string, unknown>>;
  tasks: Array<Record<string, unknown>>;
  drafts: Array<Record<string, unknown>>;
  calendar: Array<Record<string, unknown>>;
  brandVoices: Array<Record<string, unknown>>;
  videos: Array<Record<string, unknown>>;
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'workspace.json');

// Strict path confinement check
if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid workspace storage path');
}

const EMPTY_STATE: StoredWorkspaceState = {
  projects: [],
  tasks: [],
  drafts: [],
  calendar: [],
  brandVoices: [],
  videos: [],
  updatedAt: new Date().toISOString(),
};

function ensureStore(): StoredWorkspaceState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      fs.writeFileSync(STORE_PATH, JSON.stringify(EMPTY_STATE, null, 2), 'utf8');
      return { ...EMPTY_STATE };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredWorkspaceState>;
    return {
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
      calendar: Array.isArray(parsed.calendar) ? parsed.calendar : [],
      brandVoices: Array.isArray(parsed.brandVoices) ? parsed.brandVoices : [],
      videos: Array.isArray(parsed.videos) ? parsed.videos : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return { ...EMPTY_STATE };
  }
}

function saveStore(state: StoredWorkspaceState): StoredWorkspaceState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const next: StoredWorkspaceState = {
    ...state,
    updatedAt: new Date().toISOString(),
  };
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
  return next;
}

export function getWorkspaceSnapshot(): StoredWorkspaceState {
  return ensureStore();
}

export function seedOrReplaceWorkspace(partial: Partial<StoredWorkspaceState>): StoredWorkspaceState {
  const current = ensureStore();
  return saveStore({
    projects: Array.isArray(partial.projects) ? partial.projects.slice(0, 40) : current.projects,
    tasks: Array.isArray(partial.tasks) ? partial.tasks.slice(0, 200) : current.tasks,
    drafts: Array.isArray(partial.drafts) ? partial.drafts.slice(0, 200) : current.drafts,
    calendar: Array.isArray(partial.calendar) ? partial.calendar.slice(0, 200) : current.calendar,
    brandVoices: Array.isArray(partial.brandVoices) ? partial.brandVoices.slice(0, 40) : current.brandVoices,
    videos: Array.isArray(partial.videos) ? partial.videos.slice(0, 60) : current.videos,
    updatedAt: new Date().toISOString(),
  });
}

export function upsertWorkspaceItem(
  collection: keyof Omit<StoredWorkspaceState, 'updatedAt'>,
  item: Record<string, unknown>,
): StoredWorkspaceState {
  const state = ensureStore();
  const list = state[collection];
  const id = typeof item.id === 'string' ? item.id : '';
  if (!id) return state;

  const existingIdx = list.findIndex((entry) => entry.id === id);
  const nextList =
    existingIdx >= 0
      ? list.map((entry, idx) => (idx === existingIdx ? { ...entry, ...item } : entry))
      : [item, ...list];

  return saveStore({
    ...state,
    [collection]: nextList.slice(0, 200),
  });
}

export function deleteWorkspaceItem(
  collection: keyof Omit<StoredWorkspaceState, 'updatedAt'>,
  id: string,
): StoredWorkspaceState {
  const state = ensureStore();
  return saveStore({
    ...state,
    [collection]: state[collection].filter((entry) => entry.id !== id),
  });
}

export function resetWorkspaceStore(): StoredWorkspaceState {
  return saveStore({ ...EMPTY_STATE });
}
