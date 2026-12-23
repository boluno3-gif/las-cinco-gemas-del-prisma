// SessionClock e IdleMonitor (capítulo 3). Reloj monotónico inyectable; un
// ajuste hacia atrás del reloj del sistema nunca reduce la inactividad.
export interface Clock { now(): number }

export class SessionClock implements Clock {
  private lastWall = Date.now();
  private lastPerf = performance.now();
  private acc = 0;
  now(): number {
    // Combina performance.now (monotónico, puede pausarse en suspensión) y
    // Date.now (sigue en suspensión, pero puede retroceder): se toma el mayor
    // avance positivo, así la suspensión cuenta y un reloj hacia atrás no resta.
    const wall = Date.now();
    const perf = performance.now();
    const dWall = wall - this.lastWall;
    const dPerf = perf - this.lastPerf;
    this.acc += Math.max(0, dPerf, dWall);
    this.lastWall = wall;
    this.lastPerf = perf;
    return this.acc;
  }
}

export type IdlePolicy = { warnAt: number; expireAt: number } | null;

export class IdleMonitor {
  private last: number;
  private warned = false;
  private policy: IdlePolicy = null;
  private timer: number | undefined;

  constructor(private clock: Clock, private onWarn: (remaining: number) => void,
    private onTick: (remaining: number) => void, private onExpire: () => void) {
    this.last = clock.now();
  }

  arm(policy: IdlePolicy) {
    this.policy = policy;
    this.registerActivity();
    if (this.timer === undefined) this.timer = window.setInterval(() => this.check(), 250);
  }

  registerActivity() {
    this.last = this.clock.now();
    this.warned = false;
  }

  get warningShown() { return this.warned; }

  idleFor(): number { return this.clock.now() - this.last; }

  /** Comprueba en el momento (foco, visibilidad, reanudación). La limpieza tiene prioridad. */
  check(): boolean {
    if (!this.policy) return false;
    const idle = this.idleFor();
    if (idle >= this.policy.expireAt) { this.policy = null; this.warned = false; this.onExpire(); return true; }
    if (idle >= this.policy.warnAt) {
      const remaining = Math.ceil((this.policy.expireAt - idle) / 1000);
      if (!this.warned) { this.warned = true; this.onWarn(remaining); } else this.onTick(remaining);
    }
    return false;
  }

  disarm() { this.policy = null; this.warned = false; }
}
