/** Keyboard, mouse and touch input -> Game methods. */
import { isHebrewLetter, toBase } from '../core/hebrew';
import type { Renderer } from '../render/renderer';
import type { Game } from './game';

type Dir = 'up' | 'down' | 'left' | 'right';

const ARROWS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
// WASD only on a Latin layout: on a Hebrew layout these keys type letters (ש, ד…).
const WASD: Record<string, Dir> = { w: 'up', s: 'down', a: 'left', d: 'right' };
const SLATE_CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];

export function bindInput(game: Game, renderer: Renderer, canvas: HTMLCanvasElement): void {
  let held: Dir | null = null;

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    const g = game;

    if (g.mode === 'PROLOGUE') {
      if (e.key === 'Enter' || e.key === ' ') g.nextProloguePage();
      else if (e.key === 'Escape') g.beginJourney();
      e.preventDefault();
      return;
    }
    if (g.mode === 'VICTORY' && (e.key === 'Enter' || e.key === 'Escape')) return void g.closeVictory();
    if (g.mode === 'DEFEAT' && e.key === 'Enter') return void g.retryCombat();

    const dir = ARROWS[e.key] ?? WASD[e.key];
    if (dir) {
      e.preventDefault();
      if (g.mode === 'TACTICAL_COMBAT') {
        if (!e.repeat) g.stepCombat(dir);
      } else if (g.mode === 'EXPLORATION') {
        held = dir;
        g.setHeld(dir);
      }
      return;
    }

    const slate = SLATE_CODES.indexOf(e.code);
    if (slate >= 0) {
      g.pickSlateIndex(slate);
      e.preventDefault();
      return;
    }

    if (e.key === 'Enter') {
      if (g.mode === 'ROOT_CASTING') g.confirmCast();
      else if (g.mode === 'TACTICAL_COMBAT') g.endTurn();
      e.preventDefault();
      return;
    }
    if (e.key === 'Backspace') {
      g.removeLastLetter();
      e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      if (g.mode === 'DIALOGUE_LEXICON') g.closeLexicon();
      else g.cancelCast();
      return;
    }

    // Hebrew keyboard: typing a letter picks it from the slate.
    if (e.key.length === 1 && isHebrewLetter(e.key) && g.inventory.includes(toBase(e.key))) {
      g.pickLetter(e.key);
      return;
    }
    if (e.code === 'KeyL') g.openLexicon();
  });

  window.addEventListener('keyup', (e) => {
    const dir = ARROWS[e.key] ?? WASD[e.key];
    if (dir && dir === held) {
      held = null;
      game.setHeld(null);
    }
  });
  window.addEventListener('blur', () => {
    held = null;
    game.setHeld(null);
  });

  const toTile = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const sx = ((e.clientX - r.left) / r.width) * canvas.width;
    const sy = ((e.clientY - r.top) / r.height) * canvas.height;
    return renderer.screenToTile(sx, sy);
  };
  canvas.addEventListener('pointermove', (e) => {
    game.hoverTile = toTile(e);
  });
  canvas.addEventListener('pointerleave', () => {
    game.hoverTile = null;
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (game.mode === 'PROLOGUE') return;
    game.clickTile(toTile(e));
  });
}
