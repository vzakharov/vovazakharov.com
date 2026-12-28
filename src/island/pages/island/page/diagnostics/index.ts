/**
 * The diagnostics laid over the running island, shown by key: what reproduces a
 * view, how fast it draws, and what each look costs. The scene they read is
 * `scene`'s; the canvas under them is `screen`'s.
 */

export { installDiagnostics, type Panel } from './ui/diagnostics';
export { DiagnosticsPanel } from './ui/diagnostics-panel';
