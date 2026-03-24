import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '../main/types'

// Expose a typed API to the renderer process
const api = {
  // Folder pairs
  pairs: {
    list: () => ipcRenderer.invoke(IPC.PAIRS_LIST),
    get: (id: string) => ipcRenderer.invoke(IPC.PAIRS_GET, id),
    create: (payload: unknown) => ipcRenderer.invoke(IPC.PAIRS_CREATE, payload),
    update: (id: string, updates: unknown) => ipcRenderer.invoke(IPC.PAIRS_UPDATE, id, updates),
    delete: (id: string) => ipcRenderer.invoke(IPC.PAIRS_DELETE, id),
  },

  // Scanning
  scan: {
    start: (payload: { pairId: string; mode?: 'quick' | 'smart' | 'deep' }) =>
      ipcRenderer.invoke(IPC.SCAN_START, payload),
    cancel: (sessionId: string) => ipcRenderer.invoke(IPC.SCAN_CANCEL, sessionId),
    onProgress: (callback: (data: unknown) => void) => {
      const handler = (_: Electron.IpcRendererEvent, data: unknown) => callback(data)
      ipcRenderer.on(IPC.SCAN_PROGRESS, handler)
      return () => ipcRenderer.off(IPC.SCAN_PROGRESS, handler)
    },
  },

  // Hashing
  hash: {
    file: (absPath: string) => ipcRenderer.invoke(IPC.HASH_FILE, absPath),
    pair: (payload: { sessionId: string; relativePaths?: string[] }) =>
      ipcRenderer.invoke(IPC.HASH_PAIR, payload),
    onProgress: (callback: (data: unknown) => void) => {
      const handler = (_: Electron.IpcRendererEvent, data: unknown) => callback(data)
      ipcRenderer.on(IPC.HASH_PROGRESS, handler)
      return () => ipcRenderer.off(IPC.HASH_PROGRESS, handler)
    },
  },

  // Comparisons
  compare: {
    list: (payload: {
      sessionId: string
      status?: string
      search?: string
      limit?: number
      offset?: number
    }) => ipcRenderer.invoke(IPC.COMPARE_LIST, payload),
    getSession: (sessionId: string) => ipcRenderer.invoke(IPC.COMPARE_GET_SESSION, sessionId),
    sessionsForPair: (pairId: string, limit?: number) =>
      ipcRenderer.invoke(IPC.COMPARE_SESSIONS_FOR_PAIR, pairId, limit),
  },

  // Baselines
  baseline: {
    set: (payload: { pairId: string; sessionId: string; notes?: string }) =>
      ipcRenderer.invoke(IPC.BASELINE_SET, payload),
    get: (pairId: string) => ipcRenderer.invoke(IPC.BASELINE_GET, pairId),
    delete: (pairId: string) => ipcRenderer.invoke(IPC.BASELINE_DELETE, pairId),
  },

  // Sync
  sync: {
    preview: (payload: { sessionId: string }) => ipcRenderer.invoke(IPC.SYNC_PREVIEW, payload),
    execute: (payload: {
      sessionId: string
      actions: unknown[]
      verifyAfterCopy?: boolean
    }) => ipcRenderer.invoke(IPC.SYNC_EXECUTE, payload),
    cancel: (operationId: string) => ipcRenderer.invoke(IPC.SYNC_CANCEL, operationId),
    onProgress: (callback: (data: unknown) => void) => {
      const handler = (_: Electron.IpcRendererEvent, data: unknown) => callback(data)
      ipcRenderer.on(IPC.SYNC_PROGRESS, handler)
      return () => ipcRenderer.off(IPC.SYNC_PROGRESS, handler)
    },
  },

  // History
  history: {
    sessions: (payload: { pairId?: string; limit?: number; offset?: number }) =>
      ipcRenderer.invoke(IPC.HISTORY_SESSIONS, payload),
    sessionDetail: (sessionId: string) =>
      ipcRenderer.invoke(IPC.HISTORY_SESSION_DETAIL, sessionId),
  },

  // System
  dialog: {
    openFolder: () => ipcRenderer.invoke(IPC.DIALOG_OPEN_FOLDER),
  },
  app: {
    getDataPath: () => ipcRenderer.invoke(IPC.APP_GET_DATA_PATH),
  },
}

contextBridge.exposeInMainWorld('api', api)

export type VeritasAPI = typeof api
