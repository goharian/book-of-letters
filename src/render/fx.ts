/** Short-lived visual effects: particles, floating numbers, flashes and screen shake. */

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  gravity: number;
  delay: number;
}

export interface Floater {
  text: string;
  x: number;
  y: number;
  life: number;
  color: string;
}

export interface Flash {
  color: string;
  life: number;
  max: number;
}

export class Effects {
  particles: Particle[] = [];
  floaters: Floater[] = [];
  flashes: Flash[] = [];
  shake = 0;

  burst(
    x: number,
    y: number,
    colors: readonly string[],
    count: number,
    opts: { speed?: number; gravity?: number; size?: number; life?: number; delay?: number; up?: boolean } = {},
  ): void {
    const speed = opts.speed ?? 90;
    for (let i = 0; i < count; i++) {
      const a = opts.up ? -Math.PI / 2 + (Math.random() - 0.5) * 1.6 : Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      const life = (opts.life ?? 0.9) * (0.6 + Math.random() * 0.6);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life,
        max: life,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: opts.size ?? 4,
        gravity: opts.gravity ?? 0,
        delay: opts.delay ?? 0,
      });
    }
  }

  text(text: string, x: number, y: number, color: string): void {
    this.floaters.push({ text, x, y, life: 1.2, color });
  }

  flash(color: string, duration = 0.35): void {
    this.flashes.push({ color, life: duration, max: duration });
  }

  update(dt: number): void {
    for (const p of this.particles) {
      if (p.delay > 0) {
        p.delay -= dt;
        continue;
      }
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= 0.97;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= 34 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const f of this.flashes) f.life -= dt;
    this.flashes = this.flashes.filter((f) => f.life > 0);
    this.shake = Math.max(0, this.shake - dt * 30);
  }

  /** Draws particles and floaters in world space (the caller has applied the camera). */
  drawWorld(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      if (p.delay > 0) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.min(1, f.life * 1.5);
      ctx.strokeStyle = 'rgba(42,26,18,0.9)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  /** Full-screen flashes, drawn in screen space. */
  drawScreen(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    for (const f of this.flashes) {
      ctx.globalAlpha = (f.life / f.max) * 0.6;
      ctx.fillStyle = f.color;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalAlpha = 1;
  }
}
