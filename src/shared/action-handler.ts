export type CardAction = 'tap' | 'hold' | 'double_tap';

type Options = {
  enabled: () => boolean;
  configured: (action: CardAction) => boolean;
  emit: (action: CardAction) => void;
};

type Pointer = { id: number; x: number; y: number; started: number; type: string };

// Click stays the source of tap activation (including native keyboard activation).
// Hold is emitted only after release; cancelled gestures cannot become taps.
export class CardActionHandler {
  private pointer?: Pointer;
  private tapTimer?: number;
  private suppressClick = false;
  private readonly options: Options;

  constructor(options: Options) {
    this.options = options;
  }

  reset = () => {
    window.clearTimeout(this.tapTimer);
    this.tapTimer = undefined;
    this.pointer = undefined;
    this.suppressClick = false;
  };

  pointerDown = (event: PointerEvent) => {
    if (!event.isPrimary) {
      if (this.pointer && event.pointerType === 'touch') {
        this.pointer = undefined;
        this.suppressClick = true;
      }
      return;
    }
    if (event.button !== 0 || !this.options.enabled()) return;
    this.suppressClick = false;
    this.pointer = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      started: event.timeStamp,
      type: event.pointerType,
    };
  };

  pointerMove = (event: PointerEvent) => {
    const pointer = this.pointer;
    if (!pointer || pointer.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 10) {
      this.cancelPointer(event);
    }
  };

  pointerUp = (event: PointerEvent) => {
    const pointer = this.pointer;
    if (!pointer || pointer.id !== event.pointerId) return;
    this.pointer = undefined;
    if (!this.options.enabled()) {
      this.suppressClick = true;
      return;
    }
    if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 10) {
      this.suppressClick = true;
      return;
    }
    if (event.timeStamp - pointer.started >= 500 && this.options.configured('hold')) {
      this.suppressClick = true;
      this.options.emit('hold');
    }
  };

  cancelPointer = (event: PointerEvent) => {
    if (this.pointer?.id !== event.pointerId) return;
    this.pointer = undefined;
    this.suppressClick = true;
  };

  blur = () => {
    if (this.pointer) {
      this.pointer = undefined;
      this.suppressClick = true;
    }
  };

  click = (event: MouseEvent) => {
    if (!this.options.enabled()) return;
    // Native click events are not guaranteed to preserve pointerdown's isPrimary flag.
    // detail === 0 is keyboard/assistive-technology activation, not a held pointer.
    if (event.detail === 0) {
      this.emit('tap');
      return;
    }
    if (this.suppressClick) {
      event.preventDefault();
      event.stopPropagation();
      this.suppressClick = false;
      return;
    }
    if (!this.options.configured('double_tap')) {
      this.emit('tap');
      return;
    }
    if (this.tapTimer !== undefined) {
      window.clearTimeout(this.tapTimer);
      this.tapTimer = undefined;
      this.emit('double_tap');
      return;
    }
    this.tapTimer = window.setTimeout(() => {
      this.tapTimer = undefined;
      this.emit('tap');
    }, 260);
  };

  doubleClick = (event: MouseEvent) => {
    if (this.options.configured('double_tap')) event.preventDefault();
  };

  contextMenu = (event: MouseEvent) => {
    if (this.pointer && this.pointer.type !== 'mouse' && this.options.configured('hold')) {
      event.preventDefault();
    }
  };

  keyboard = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (!event.repeat) this.emit('tap');
  };

  private emit(action: CardAction) {
    if (this.options.enabled() && this.options.configured(action)) this.options.emit(action);
  }
}
