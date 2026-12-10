export const algorithms = ['FIFO', 'LRU', 'CLOCK'] as const;
export type Algorithm = typeof algorithms[number];
export type Frame = number | null;
export type Policy = { queue?: number[]; last_used?: number[]; reference_bits?: number[]; pointer?: number };
export type Scan = { frame: number; page: Frame; bit_before: number; action: 'fill_empty' | 'replace' | 'second_chance' };
export type Input = { algorithm: Algorithm; references: number[]; frame_count: number };
export type CompareInput = Omit<Input, 'algorithm'>;
export type Step = {
  step: number; page: number; hit: boolean; fault: boolean; event: 'hit' | 'fill' | 'replace';
  frames_before: Frame[]; frames_after: Frame[]; target_frame: number; evicted_page: Frame;
  policy_state_before: Policy; policy_state_after: Policy; clock_scan: Scan[];
  cumulative_hits: number; cumulative_faults: number; explanation: string;
};
export type Summary = { total_references: number; total_hits: number; total_faults: number; total_replacements: number; hit_rate: number; fault_rate: number };
export type State = { frames: Frame[]; policy: Policy };
export type Result = { schema_version: string; input: Input; initial_state: State; steps: Step[]; summary: Summary; final_state: State };
export type Comparison = { input: CompareInput; results: Record<Algorithm, Result> };
export type Sensitivity = { input: { references: number[] }; results: { frame_count: number; algorithms: Record<Algorithm, Summary> }[] };
export type Preset = { id: string; title: string; category: string; required: boolean; description: string; question: string; references: number[]; frame_count: number; algorithms: Algorithm[]; mode: 'compare' | 'simulate' | 'sensitivity'; compare_frame_counts?: number[] };
export const BELADY = [1,2,3,4,1,2,5,1,2,3,4,5];
export const label = (a: Algorithm) => a === 'CLOCK' ? 'Clock' : a;
export const percent = (n: number) => (n * 100).toFixed(2).replace(/\.00$/, '') + '%';
export function parseReferences(raw: string): number[] {
  const s = raw.trim();
  if (!s) throw new Error('请输入至少一个页号。');
  if (!/^\d+(?:(?:\s*[,，]\s*|\s+)\d+)*$/.test(s)) throw new Error('页号必须为非负整数，使用逗号或空格分隔。');
  const values = s.split(/[,，\s]+/).map(Number);
  if (values.length > 30) throw new Error('访问序列最多允许 30 项。');
  if (values.some(x => !Number.isSafeInteger(x) || x < 0)) throw new Error('页号超出安全整数范围。');
  return values;
}
const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
async function response(path: string, data?: unknown): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10000);
  try {
    const r = await fetch(base + path, {
      signal: controller.signal,
      ...(data === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
    });
    if (!r.ok) {
      let message = '请求失败（HTTP ' + r.status + '）';
      try {
        const e = await r.json();
        if (typeof e.detail === 'string') message += '：' + e.detail;
        if (Array.isArray(e.detail)) message += '：' + e.detail.map((v: { msg?: string }) => v.msg || '参数错误').join('；');
      } catch { /* keep HTTP status */ }
      throw new Error(message);
    }
    return r;
  } catch (e) {
    if (e instanceof TypeError || (e instanceof DOMException && e.name === 'AbortError')) throw new Error('无法连接后端，请确认服务已启动后重试。');
    throw e;
  } finally { window.clearTimeout(timer); }
}
async function json<T>(path: string, data?: unknown): Promise<T> {
  return (await response(path, data)).json() as Promise<T>;
}
export const api = {
  health: () => json<{status: string; version: string; device: string}>('/api/health'),
  simulate: (input: Input) => json<Result>('/api/simulate', input),
  compare: (input: CompareInput) => json<Comparison>('/api/compare', input),
  sensitivity: (references: number[]) => json<Sensitivity>('/api/sensitivity', {references}),
  presets: () => json<{experiments: Preset[]}>('/api/experiments'),
  export: async (input: Input, format: 'json' | 'csv') => (await response('/api/export', {...input, format})).blob()
};
export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function downloadJSON(data: unknown, name: string) {
  download(new Blob([JSON.stringify(data, null, 2)], {type:'application/json'}), name);
}
export const errorText = (e: unknown) => e instanceof Error ? e.message : '操作失败，请重试。';
