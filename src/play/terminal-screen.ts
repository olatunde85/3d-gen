/**
 * Download terminals: each staged download has a terminal (a console with a lit monitor in the world, see scene.ts),
 * and while the player holds Interact at one, its screen fills the middle of the view: the file transfer running, its
 * files ticking off and the percentage climbing. The same picture is on the terminal's own monitor.
 */
import { drawTerminal, type TerminalState } from '../venues/screens';
import { stepDuration, stepLabel } from './objectives';
import type { EscapeGame } from './runtime';

/** The state of the terminal for staged step `index`. */
export function terminalState(game: EscapeGame, index: number): TerminalState {
  const staged = game.stagedSteps[index], label = staged ? stepLabel(staged.step) : 'Secure terminal';
  if (index < game.stepIndex) return { progress: 1, active: false, done: true, time: game.time, label };
  if (index > game.stepIndex || !staged) return { progress: 0, active: false, time: game.time, label };
  return { progress: Math.min(1, game.stepProgress / stepDuration(staged.step)), active: game.downloading, time: game.time, label };
}

/** The overlay: shown while the player downloads, and for a moment after a download completes. */
export function terminalOverlay(root: HTMLElement) {
  const panel = root.querySelector<HTMLElement>('#terminal-screen'), canvas = panel?.querySelector('canvas');
  let shown = -1, doneAt = -1, lastIndex = -1, lastGame: EscapeGame | undefined;
  return (game: EscapeGame, paused: boolean) => {
    if (!panel || !canvas) return;
    // A new game (the next chapter, the city, a restart) starts its clock and steps again: nothing carries over.
    if (game !== lastGame || game.time < doneAt) { shown = -1;doneAt = -1;lastIndex = game.stepIndex;lastGame = game; }
    const step = game.stagedSteps[game.stepIndex], current = step?.step.type === 'download' ? game.stepIndex : -1;
    // A download just finished: keep the screen up briefly to show it complete.
    if (lastIndex >= 0 && game.stepIndex > lastIndex && game.stagedSteps[lastIndex]?.step.type === 'download') { shown = lastIndex;doneAt = game.time; }
    lastIndex = game.stepIndex;
    if (game.downloading && current >= 0) { shown = current;doneAt = -1; }
    const visible = !paused && shown >= 0 && (game.downloading || doneAt >= 0 && game.time - doneAt < 1.4);
    panel.hidden = !visible;
    if (!visible) { if (!game.downloading && doneAt < 0) shown = -1;return; }
    const g = canvas.getContext('2d');if (g) drawTerminal(g, canvas.width, canvas.height, terminalState(game, shown));
  };
}
