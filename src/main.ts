import './styles.css';
import { Game } from './game/game';
import { bindInput } from './game/input';
import { LETTER_FONT } from './render/art';
import { Renderer } from './render/renderer';
import { Hud } from './ui/hud';

async function start(): Promise<void> {
  // Canvas text needs the font loaded before the first frame; don't wait forever offline.
  await Promise.race([
    document.fonts?.load(`700 30px ${LETTER_FONT}`).catch(() => undefined),
    new Promise((r) => setTimeout(r, 1500)),
  ]);

  const root = document.getElementById('app')!;
  const canvas = document.getElementById('world') as HTMLCanvasElement;
  const game = new Game();
  const renderer = new Renderer(canvas, game);
  const hud = new Hud(root, game);
  bindInput(game, renderer, canvas);

  // Handy for debugging and for automated play-tests.
  (window as unknown as { game: Game }).game = game;

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt);
    renderer.render(dt);
    hud.update();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

void start();
