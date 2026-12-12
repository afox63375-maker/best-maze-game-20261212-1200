// Keyboard and mouse for The Ninth Lantern. WASD and the arrow keys steer the
// keeper (the most recently pressed direction wins, so corners feel instant);
// clicking a corridor asks the keeper to walk the open route there; buttons in
// the panel answer to the mouse. P pauses, R restarts the level, M mutes.

const KEY_DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
};

export class Input {
  /**
   * `handlers` supplies: onAction(name) for pause/restart/mute/confirm,
   * onCell(x, y) for a maze click, onButton(id) for a panel button, and
   * `toStage(clientX, clientY)` + `cellAt(stageX, stageY)` + `buttonAt(x, y)`
   * geometry from the renderer, so input never guesses where things are drawn.
   */
  constructor(canvas, handlers) {
    this.handlers = handlers;
    this.held = []; // direction codes, most recent last
    this.mouse = { x: -1, y: -1, down: false };
    window.addEventListener('keydown', (event) => this.keyDown(event));
    window.addEventListener('keyup', (event) => this.keyUp(event));
    window.addEventListener('blur', () => {
      this.held = [];
    });
    canvas.addEventListener('pointermove', (event) => {
      const point = handlers.toStage(event.clientX, event.clientY);
      this.mouse.x = point.x;
      this.mouse.y = point.y;
    });
    canvas.addEventListener('pointerdown', (event) => {
      const point = handlers.toStage(event.clientX, event.clientY);
      this.mouse.x = point.x;
      this.mouse.y = point.y;
      this.mouse.down = true;
      handlers.onAnyGesture();
      const button = handlers.buttonAt(point.x, point.y);
      if (button) {
        handlers.onButton(button);
        return;
      }
      const cell = handlers.cellAt(point.x, point.y);
      if (cell) handlers.onCell(cell.x, cell.y);
      else handlers.onStageClick(point.x, point.y);
    });
    window.addEventListener('pointerup', () => {
      this.mouse.down = false;
    });
  }

  keyDown(event) {
    if (KEY_DIRECTIONS[event.code]) {
      event.preventDefault();
      if (!this.held.includes(event.code)) this.held.push(event.code);
      this.handlers.onAnyGesture();
      return;
    }
    if (event.repeat) return;
    this.handlers.onAnyGesture();
    if (event.code === 'KeyP' || event.code === 'Escape') this.handlers.onAction('pause');
    else if (event.code === 'KeyR') this.handlers.onAction('restart');
    else if (event.code === 'KeyM') this.handlers.onAction('mute');
    else if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      this.handlers.onAction('confirm');
    } else if (event.code === 'KeyH') this.handlers.onAction('help');
  }

  keyUp(event) {
    this.held = this.held.filter((code) => code !== event.code);
  }

  /** The direction the keeper should try right now, or null when no key is held. */
  wantedDirection() {
    if (this.held.length === 0) return null;
    return KEY_DIRECTIONS[this.held[this.held.length - 1]];
  }
}
