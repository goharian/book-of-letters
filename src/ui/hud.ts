/**
 * The HTML interface: bottom UI bar (GDD §3.2) and full-screen overlays
 * (prologue, Book of Roots, victory, defeat). Text is real HTML, so Hebrew
 * renders crisply and right-to-left.
 */
import { isStaggered } from '../core/combat';
import { LETTER_NAMES, displayWord, toDisplay, translit } from '../core/hebrew';
import { ROOTS_BY_KEY } from '../data/roots';
import { drawPortrait } from '../render/art';
import type { Music } from '../audio/music';
import type { Game } from '../game/game';
import { tLine } from './i18n';

const SLATE_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export class Hud {
  private lastVersion = -1;
  private lastMode = '';
  private els: {
    slate: HTMLElement;
    context: HTMLElement;
    hpText: HTMLElement;
    spText: HTMLElement;
    hpBar: HTMLElement;
    spBar: HTMLElement;
    lv: HTMLElement;
    name: HTMLElement;
    overlay: HTMLElement;
    lang: HTMLButtonElement;
    book: HTMLButtonElement;
    mute: HTMLButtonElement;
    slateTitle: HTMLElement;
  };

  constructor(root: HTMLElement, private game: Game, private music?: Music) {
    const $ = <T extends HTMLElement>(sel: string) => root.querySelector(sel) as T;
    this.els = {
      slate: $('#slate-letters'),
      context: $('#context'),
      hpText: $('#hp-text'),
      spText: $('#sp-text'),
      hpBar: $('#hp-bar'),
      spBar: $('#sp-bar'),
      lv: $('#lv'),
      name: $('#hero-name'),
      overlay: $('#overlay'),
      lang: $('#btn-lang'),
      book: $('#btn-book'),
      mute: $('#btn-mute'),
      slateTitle: $('#slate-title'),
    };
    drawPortrait($<HTMLCanvasElement>('#portrait'));
    root.addEventListener('click', (e) => this.onClick(e));
  }

  private onClick(e: Event): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!el) return;
    const g = this.game;
    const arg = el.dataset.arg ?? '';
    switch (el.dataset.action) {
      case 'letter':
        g.pickLetter(arg);
        break;
      case 'confirm':
        g.confirmCast();
        break;
      case 'clear':
        g.removeLastLetter();
        break;
      case 'cancel':
        g.cancelCast();
        break;
      case 'endTurn':
        g.endTurn();
        break;
      case 'lexicon':
        g.openLexicon();
        break;
      case 'closeLexicon':
        g.closeLexicon();
        break;
      case 'useRoot':
        g.useRootFromLexicon(arg);
        break;
      case 'slot':
        g.chooseSlot(Number(arg));
        break;
      case 'lang':
        g.toggleLang();
        break;
      case 'mute':
        this.music?.toggleMute();
        g.touch();
        break;
      case 'next':
        g.nextProloguePage();
        break;
      case 'skip':
        g.beginJourney();
        break;
      case 'victory':
        g.closeVictory();
        break;
      case 'retry':
        g.retryCombat();
        break;
    }
  }

  update(): void {
    const g = this.game;
    if (g.version === this.lastVersion && g.mode === this.lastMode) return;
    this.lastVersion = g.version;
    this.lastMode = g.mode;
    const tr = g.tr.bind(g);
    document.documentElement.lang = g.lang;

    // status
    this.els.name.textContent = tr('ui.name');
    this.els.lv.textContent = `LV ${String(g.lv).padStart(2, '0')}`;
    this.els.hpText.textContent = `${g.hp}/${g.maxHp}`;
    this.els.spText.textContent = `${g.sp}/${g.maxSp}`;
    this.els.hpBar.style.width = `${(100 * g.hp) / g.maxHp}%`;
    this.els.spBar.style.width = `${(100 * g.sp) / g.maxSp}%`;
    this.els.lang.textContent = tr('ui.lang');
    this.els.book.textContent = tr('ui.lexicon');
    const muted = this.music?.muted ?? false;
    this.els.mute.textContent = muted ? '🔇' : '🔊';
    this.els.mute.title = tr(muted ? 'ui.soundOn' : 'ui.soundOff');
    this.els.mute.setAttribute('aria-label', this.els.mute.title);
    this.els.slateTitle.textContent = tr('ui.slateTitle');

    this.renderSlate();
    this.renderContext();
    this.renderOverlay();
  }

  private renderSlate(): void {
    const g = this.game;
    const enabled = g.canCompose();
    const used = new Map<string, number>();
    for (const l of g.compose) used.set(l, (used.get(l) ?? 0) + 1);
    this.els.slate.innerHTML = g.inventory
      .map((l, i) => {
        const sel = used.has(l) ? ' selected' : '';
        const name = LETTER_NAMES[l]?.[g.lang] ?? l;
        const cap = g.lang === 'en' ? `<span class="tl">${translit([l])}</span>` : '';
        return `<button class="letter${sel}" data-action="letter" data-arg="${l}" ${enabled ? '' : 'disabled'}
          title="${esc(name)} (${SLATE_KEYS[i] ?? ''})" aria-label="${esc(name)}">${cap}<span class="glyph">${l}</span><span class="key">${SLATE_KEYS[i] ?? ''}</span></button>`;
      })
      .join('');
  }

  private renderContext(): void {
    const g = this.game;
    const tr = g.tr.bind(g);
    const c = g.combat;
    let html = '';

    if (g.mode === 'PROLOGUE') {
      html = `<div class="msg" dir="auto">${esc(tr('pro.context'))}</div>
        <div class="hint" dir="auto">${esc(tr('pro.controls'))}</div>`;
    } else if (g.mode === 'ROOT_CASTING') {
      const implant = g.canImplant;
      const slots = [0, 1, 2].map((i) => g.compose[i] ?? null);
      const shown = toDisplay(g.compose.length === 3 ? g.compose : slots);
      const tiles = slots
        .map((l, i) => {
          const glyph = l ? (g.compose.length === 3 ? (shown[i] as string) : l) : '';
          const cap = g.lang === 'en' && l ? `<span class="tl">${translit([l])}</span>` : '';
          return `<span class="slot${l ? ' filled' : ''}">${cap}${glyph}</span>`;
        })
        .join('');
      const key = g.compose.join('');
      const known = g.compose.length === 3 ? ROOTS_BY_KEY.get(key) : undefined;
      const preview = known && g.discovered.has(known.id) ? `<span class="preview">${esc(known.name[g.lang])} · ${known.sp_cost} SP</span>` : '';
      const confirmLabel = implant && g.compose.length === 1 ? tr('ui.implant') : tr('ui.cast');
      const hint = implant ? tr('ui.implantHint', { cost: g.implantCost }) : tr('ui.composeHint');
      html = `
        <div class="compose" dir="rtl">${tiles}${preview}</div>
        <div class="hint" dir="auto">${esc(hint)}</div>
        <div class="actions">
          <button class="btn primary" data-action="confirm">${esc(confirmLabel)}</button>
          <button class="btn" data-action="clear">${esc(tr('ui.clear'))}</button>
          <button class="btn" data-action="cancel">${esc(tr('ui.cancel'))}</button>
        </div>`;
    } else if (g.mode === 'TACTICAL_COMBAT' && c) {
      if (g.combatPick?.kind === 'tile') {
        html = `<p class="msg" dir="auto">${esc(tr('ui.chooseTile', { name: displayWord([...g.combatPick.root.letters], '-') }))}</p>
          <div class="actions"><button class="btn" data-action="cancel">${esc(tr('ui.cancel'))}</button></div>`;
      } else if (g.combatPick?.kind === 'slot') {
        const shown = toDisplay(c.enemy.letters);
        const buttons = c.enemy.letters
          .map((_, i) => `<button class="btn letter-btn" data-action="slot" data-arg="${i}">${shown[i]}</button>`)
          .join('');
        html = `<p class="msg" dir="auto">${esc(tr('ui.chooseSlot'))}</p>
          <div class="actions"><span class="slot-choice" dir="rtl">${buttons}</span>
          <button class="btn" data-action="cancel">${esc(tr('ui.cancel'))}</button></div>`;
      } else {
        const lines = g.combatLog.slice(-2);
        const logHtml = lines
          .map((l, i) => `<p class="msg${i < lines.length - 1 ? ' old' : ''}" dir="auto">${esc(tLine(g.lang, l))}</p>`)
          .join('');
        const info = tr('ui.turnInfo', {
          turn: c.turn,
          moves: c.player.movesLeft,
          action: tr(c.player.actionUsed ? 'ui.actionUsed' : 'ui.actionReady'),
        });
        const gap = isStaggered(c.enemy) && c.enemy.status === 'active' && !c.player.actionUsed;
        html = `${logHtml}
          <div class="actions">
            <span class="turn-info" dir="auto">${esc(info)}</span>
            ${gap ? `<span class="hint pulse" dir="auto">${esc(tr('ui.implantHint', { cost: g.implantCost }))}</span>` : ''}
            <button class="btn primary" data-action="endTurn">${esc(tr('ui.endTurn'))} ⏎</button>
          </div>`;
      }
    } else {
      html = `<p class="msg" dir="auto">${esc(tLine(g.lang, g.message))}</p>
        <p class="controls" dir="auto">${esc(tr('ui.controls'))}</p>`;
    }
    this.els.context.innerHTML = html;
  }

  private renderOverlay(): void {
    const g = this.game;
    const tr = g.tr.bind(g);
    const o = this.els.overlay;
    let html = '';
    if (g.mode === 'PROLOGUE' && g.prologuePage < 0) {
      html = `<div class="card title-card" dir="auto">
          <h1>${esc(tr('pro.title'))}</h1>
          <p class="subtitle">${esc(tr('pro.subtitle'))}</p>
          <p class="note">${esc(tr('pro.sound'))}</p>
          <div class="actions">
            <button class="btn primary big" data-action="next">${esc(tr('ui.start'))}</button>
            <button class="btn ghost" data-action="skip">${esc(tr('ui.skip'))}</button>
          </div>
        </div>`;
    } else if (g.mode === 'PROLOGUE') {
      const n = g.prologuePage + 1;
      const dots = [0, 1, 2, 3].map((i) => `<span class="dot${i === g.prologuePage ? ' on' : ''}"></span>`).join('');
      html = `<div class="card caption" dir="auto">
          <div class="txt">
            <h2>${esc(tr(`pro.${n}.title`))}</h2>
            <p>${esc(tr(`pro.${n}.text`))}</p>
            <span class="dots">${dots}</span>
          </div>
          <div class="actions">
            <button class="btn primary" data-action="next">${esc(tr(n === 4 ? 'ui.begin' : 'ui.continue'))}</button>
            <button class="btn ghost" data-action="skip">${esc(tr('ui.skip'))}</button>
          </div>
        </div>`;
    } else if (g.mode === 'DIALOGUE_LEXICON') {
      html = this.lexiconHtml();
    } else if (g.mode === 'VICTORY') {
      html = `<div class="card" dir="auto">
          <h2>${esc(tr('ui.victoryTitle'))}</h2>
          <p>${esc(tr('ui.victoryText', { lv: g.lv }))}</p>
          <p class="note">${esc(tr('ui.endDemo'))}</p>
          <div class="actions"><button class="btn primary" data-action="victory">${esc(tr('ui.keepExploring'))}</button></div>
        </div>`;
    } else if (g.mode === 'DEFEAT') {
      html = `<div class="card defeat" dir="auto">
          <h2>${esc(tr('ui.lostTitle'))}</h2>
          <p>${esc(tr('ui.lostText'))}</p>
          <div class="actions"><button class="btn primary" data-action="retry">${esc(tr('ui.retry'))}</button></div>
        </div>`;
    }
    o.innerHTML = html;
    o.classList.toggle('show', html !== '');
    o.classList.toggle('scene', g.mode === 'PROLOGUE' && g.prologuePage >= 0);
  }

  private lexiconHtml(): string {
    const g = this.game;
    const tr = g.tr.bind(g);
    const cards = g.allRoots
      .map((r) => {
        const known = g.discovered.has(r.id);
        const word = displayWord([...r.letters], '-');
        if (!known) {
          return `<div class="root unknown">
            <div class="word">? ? ?</div>
            <div class="meta">${esc(tr(`cat.${r.category}`))} · ${r.sp_cost} SP</div>
            <div class="desc">${esc(tr('lex.unknown'))}</div>
          </div>`;
        }
        const spell = g.canSpell(r);
        return `<div class="root">
            <div class="word">${word}</div>
            <div class="tl">${translit([...r.letters])} · ${esc(r.name.en)}</div>
            <div class="meta">${esc(r.name.he)} · ${esc(tr(`cat.${r.category}`))} · ${r.sp_cost} SP</div>
            <div class="desc"><b>${esc(tr('lex.explore'))}:</b> ${esc(r.exploration_effect.text[g.lang])}</div>
            <div class="desc"><b>${esc(tr('lex.combat'))}:</b> ${esc(r.combat_effect.text[g.lang])}</div>
            <button class="btn small" data-action="useRoot" data-arg="${r.id}" ${spell ? '' : 'disabled'}>${esc(spell ? tr('lex.use') : tr('lex.missing'))}</button>
          </div>`;
      })
      .join('');
    return `<div class="card book" dir="auto">
        <header>
          <h2>${esc(tr('lex.title'))}</h2>
          <span class="count">${esc(tr('lex.letters', { n: g.inventory.length }))}</span>
          <button class="btn" data-action="closeLexicon">${esc(tr('ui.close'))}</button>
        </header>
        <p class="sub">${esc(tr('lex.subtitle'))}</p>
        <div class="roots" dir="rtl">${cards}</div>
      </div>`;
  }
}
