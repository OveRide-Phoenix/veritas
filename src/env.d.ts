/// <reference types="vite/client" />

import type { VeritasAPI } from '../electron/preload'

declare global {
  interface Window {
    api: VeritasAPI
  }
}
