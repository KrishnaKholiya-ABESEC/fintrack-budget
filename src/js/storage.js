/**
 * Safe persistence layer wrapping window.localStorage with an in-memory fallback.
 * Prevents crashes in private browsing modes, restricted iframes, or quota limits.
 */

import {
  DEFAULT_BUDGETS,
  DEFAULT_SETTINGS,
  STORAGE_KEYS
} from './constants.js';

const memoryFallback = new Map();

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = '__fintrack_probe__';
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return window.localStorage;
    }
  } catch {
    // Fall back to in-memory storage when localStorage is blocked or full.
  }
  return null;
}

function readJson(key, fallback) {
  const store = getStorage();
  try {
    const raw = store ? store.getItem(key) : memoryFallback.get(key);
    if (!raw) return cloneValue(fallback);
    return JSON.parse(raw);
  } catch {
    return cloneValue(fallback);
  }
}

function writeJson(key, value) {
  const serialized = JSON.stringify(value);
  const store = getStorage();
  if (store) {
    try {
      store.setItem(key, serialized);
      return true;
    } catch {
      // Fall back to memory map if storage quota is exceeded.
      memoryFallback.set(key, serialized);
      return false;
    }
  }
  memoryFallback.set(key, serialized);
  return true;
}

function cloneValue(value) {
  return JSON.parse(JSON.stringify(value));
}

export function isPersistentStorageAvailable() {
  return getStorage() !== null;
}

export function loadTransactions() {
  const data = readJson(STORAGE_KEYS.TRANSACTIONS, []);
  return Array.isArray(data) ? data : [];
}

export function saveTransactions(transactions) {
  return writeJson(STORAGE_KEYS.TRANSACTIONS, Array.isArray(transactions) ? transactions : []);
}

export function loadBudgets() {
  const saved = readJson(STORAGE_KEYS.BUDGETS, DEFAULT_BUDGETS);
  return { ...DEFAULT_BUDGETS, ...(saved && typeof saved === 'object' ? saved : {}) };
}

export function saveBudgets(budgets) {
  return writeJson(STORAGE_KEYS.BUDGETS, { ...DEFAULT_BUDGETS, ...budgets });
}

export function loadGoals() {
  const data = readJson(STORAGE_KEYS.GOALS, []);
  return Array.isArray(data) ? data : [];
}

export function saveGoals(goals) {
  return writeJson(STORAGE_KEYS.GOALS, Array.isArray(goals) ? goals : []);
}

export function loadSettings() {
  const saved = readJson(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
  return {
    ...DEFAULT_SETTINGS,
    ...(saved && typeof saved === 'object' ? saved : {})
  };
}

export function saveSettings(settings) {
  return writeJson(STORAGE_KEYS.SETTINGS, { ...DEFAULT_SETTINGS, ...settings });
}

export function hasDemoBeenSeeded() {
  return readJson(STORAGE_KEYS.DEMO_SEEDED, false) === true;
}

export function markDemoSeeded(flag = true) {
  return writeJson(STORAGE_KEYS.DEMO_SEEDED, Boolean(flag));
}

export function clearAllData() {
  const store = getStorage();
  Object.values(STORAGE_KEYS).forEach((key) => {
    if (store) {
      try {
        store.removeItem(key);
      } catch {
        // Ignore removal errors
      }
    }
    memoryFallback.delete(key);
  });
}
