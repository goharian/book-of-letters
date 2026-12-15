import './styles.css';
import { Music, type Section } from './audio/music';
import { Game } from './game/game';
import { CUES } from './render/prologue';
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
  const music = new Music();
  const hud = new Hud(root, game, music);
  bindInput(game, renderer, canvas);
  // Sound may only start inside a user gesture.
  for (const ev of ['pointerdown', 'keydown'] as const) {
    window.addEventListener(ev, () => music.unlock(), { capture: true });
  }
  const director = musicDirector(music, game);

  // Handy for debugging and for automated play-tests.
  (window as unknown as { game: Game }).game = game;

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt);
    renderer.render(dt);
    hud.update();
    director();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** Chooses the music for what is on screen and fires the scene's sound cues once each. */
function musicDirector(music: Music, game: Game): () => void {
  const fired = new Set<string>();
  let wasMode = game.mode;
  return () => {
    if (!music.started) return;
    let section: Section;
    if (game.mode === 'PROLOGUE') {
      section = (['off', 'revel', 'tension', 'sinai', 'silence'] as const)[game.prologuePage + 1];
      const t = game.sceneTime;
      const cue = (page: number, at: number, name: string, play: () => void) => {
        const key = `${page}:${name}`;
        if (game.prologuePage === page && t >= at && !fired.has(key)) {
          fired.add(key);
          play();
        }
      };
      cue(1, CUES.thunder, 'thunder', () => music.thunder());
      cue(2, CUES.impact, 'impact', () => music.impact());
      cue(3, CUES.alefGlows, 'alef', () => music.chime());
    } else if (game.mode === 'DEFEAT') {
      section = 'silence';
    } else {
      section = game.inCombat && game.mode !== 'VICTORY' ? 'combat' : 'explore';
    }
    if (game.mode === 'VICTORY' && wasMode !== 'VICTORY') music.victory();
    wasMode = game.mode;
    music.setSection(section);
  };
}

void start();
