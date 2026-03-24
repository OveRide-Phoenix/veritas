import { v4 as uuidv4 } from 'uuid'
import type { ScannedFile } from '../scanner'
import { hashFile } from '../hasher'
import type { ComparisonRow, ComparisonStatus, CompareMode, SuggestedDecision } from '../types'

const MTIME_TOLERANCE_MS = 2000

export interface CompareInput {
  sessionId: string
  leftFiles: ScannedFile[]
  rightFiles: ScannedFile[]
  mode: CompareMode
  signal?: AbortSignal
  onProgress?: (hashed: number, total: number, currentFile: string) => void
}

export async function compareFiles(input: CompareInput): Promise<ComparisonRow[]> {
  const { sessionId, leftFiles, rightFiles, mode, signal, onProgress } = input

  const leftMap = new Map<string, ScannedFile>()
  const rightMap = new Map<string, ScannedFile>()
  for (const f of leftFiles) leftMap.set(f.relative_path, f)
  for (const f of rightFiles) rightMap.set(f.relative_path, f)

  const allPaths = new Set<string>([...leftMap.keys(), ...rightMap.keys()])
  const results: ComparisonRow[] = []
  let hashCount = 0
  const needsHashCount = countNeedsHash([...allPaths], leftMap, rightMap, mode)

  for (const relPath of allPaths) {
    if (signal?.aborted) break
    const left = leftMap.get(relPath)
    const right = rightMap.get(relPath)
    const row = await buildComparison({
      sessionId, relPath, left, right, mode, signal,
      onHash: (file) => { hashCount++; onProgress?.(hashCount, needsHashCount, file) },
    })
    results.push(row)
  }

  return results
}

interface BuildComparisonInput {
  sessionId: string
  relPath: string
  left: ScannedFile | undefined
  right: ScannedFile | undefined
  mode: CompareMode
  signal?: AbortSignal
  onHash?: (file: string) => void
}

async function buildComparison(input: BuildComparisonInput): Promise<ComparisonRow> {
  const { sessionId, relPath, left, right, mode, signal, onHash } = input

  const base: Omit<ComparisonRow, 'status' | 'suggested_decision'> = {
    id: uuidv4(), session_id: sessionId, relative_path: relPath,
    left_size: left?.size ?? null, right_size: right?.size ?? null,
    left_mtime: left?.mtime ?? null, right_mtime: right?.mtime ?? null,
    left_sha256: null, right_sha256: null, user_decision: null,
  }

  if (!left) return { ...base, status: 'only_right', suggested_decision: 'copy_right_to_left' }
  if (!right) return { ...base, status: 'only_left', suggested_decision: 'copy_left_to_right' }

  if (left.size !== right.size) {
    if (mode === 'quick') {
      const status = mtimeStatus(left.mtime, right.mtime)
      return { ...base, status, suggested_decision: decisionFor(status) }
    }
    const [lHash, rHash] = await Promise.all([
      computeHash(left.abs_path, signal, onHash),
      computeHash(right.abs_path, signal, onHash),
    ])
    const mts = mtimeStatus(left.mtime, right.mtime)
    const status: ComparisonStatus = lHash === rHash ? 'identical'
      : mts === 'left_newer' ? 'left_newer'
      : mts === 'right_newer' ? 'right_newer'
      : 'different'
    return { ...base, left_sha256: lHash, right_sha256: rHash, status, suggested_decision: decisionFor(status) }
  }

  const mtimeDiff = Math.abs(left.mtime - right.mtime)
  const sameTime = mtimeDiff <= MTIME_TOLERANCE_MS

  if (mode === 'quick') {
    const status: ComparisonStatus = sameTime ? 'identical' : mtimeStatus(left.mtime, right.mtime)
    return { ...base, status, suggested_decision: decisionFor(status) }
  }

  if (sameTime && mode === 'smart') {
    return { ...base, status: 'identical', suggested_decision: 'no_action' }
  }

  const [lHash, rHash] = await Promise.all([
    computeHash(left.abs_path, signal, onHash),
    computeHash(right.abs_path, signal, onHash),
  ])

  let status: ComparisonStatus
  if (lHash === rHash) {
    status = sameTime ? 'identical' : 'same_content_diff_time'
  } else {
    status = mtimeStatus(left.mtime, right.mtime)
  }

  return { ...base, left_sha256: lHash, right_sha256: rHash, status, suggested_decision: decisionFor(status) }
}

function mtimeStatus(leftMtime: number, rightMtime: number): ComparisonStatus {
  const diff = leftMtime - rightMtime
  if (Math.abs(diff) <= MTIME_TOLERANCE_MS) return 'identical'
  return diff > 0 ? 'left_newer' : 'right_newer'
}

function decisionFor(status: ComparisonStatus): SuggestedDecision {
  switch (status) {
    case 'identical': case 'same_content_diff_time': return 'no_action'
    case 'only_left': case 'left_newer': return 'copy_left_to_right'
    case 'only_right': case 'right_newer': return 'copy_right_to_left'
    case 'conflict': return 'conflict'
    default: return 'manual_review'
  }
}

async function computeHash(absPath: string, signal?: AbortSignal, onHash?: (f: string) => void): Promise<string | null> {
  const h = await hashFile(absPath, signal)
  onHash?.(absPath)
  return h
}

function countNeedsHash(paths: string[], leftMap: Map<string, ScannedFile>, rightMap: Map<string, ScannedFile>, mode: CompareMode): number {
  if (mode === 'quick') return 0
  if (mode === 'deep') return paths.filter((p) => leftMap.has(p) && rightMap.has(p)).length * 2
  let count = 0
  for (const p of paths) {
    const l = leftMap.get(p); const r = rightMap.get(p)
    if (!l || !r) continue
    if (l.size !== r.size || Math.abs(l.mtime - r.mtime) > MTIME_TOLERANCE_MS) count += 2
  }
  return count
}
