import { FlowOperators, Program, createEffect, func } from '@algebraic-effects/core';

declare global {
  interface Window {
    requestIdleCallback(...args: any[]): any;
  }
}

const raf = window.requestAnimationFrame || (fn => setTimeout(fn, 16));
const getRic = () => window.requestIdleCallback || raf;

interface RicOptions { timeout?: number };

const Scheduler = createEffect('Scheduler', {
  waitForNextFrame: func(),
  waitForIdle: func(['?options']),
  waitFor: func(['delay']),
  // setInterval equivalent using multiple continuations. Resumes the
  // continuation once per tick with the tick number (starting at 0), so
  // run the program with runMulti to fork one continuation per tick.
  // Pass ?times to stop after that many ticks (defaults to ticking forever).
  every: func(['delay', '?times'], 'number', { isMulti: true }),
  // Multiple continuation operations gated by time. Each one keeps
  // re-running the given event program (one value per run) in the
  // background and resumes the continuation with the values it emits:
  // - debounce: only the latest value is emitted, once the event program
  //   has produced no new value for `delay` ms.
  // - throttle: a value is emitted immediately, then at most one value
  //   (the latest seen in the window) every `delay` ms.
  debounce: func(['generator ...a b', 'delay', '...a'], 'b', { isMulti: true }),
  throttle: func(['generator ...a b', 'delay', '...a'], 'b', { isMulti: true }),
});

// listen :: (FlowOperators, Program, [...args], (value) -> ()) -> ()
// Re-runs the event program every time it returns a value, forwarding
// each value to onValue. Errors from the event program are thrown into
// the suspended program via throwError.
const listen = (o: FlowOperators, program: Program, args: any[], onValue: (value: any) => any) => {
  const next = () => {
    o.call.apply(null, [program, ...args]).fork(o.throwError, (value: any) => {
      onValue(value);
      next();
    });
  };
  next();
};

export const scheduler = Scheduler.handler({
  waitForNextFrame: (o: FlowOperators) => () => raf(o.resume),
  waitForIdle: (o: FlowOperators) => (options?: RicOptions) => getRic()(o.resume, options),
  waitFor: (o: FlowOperators) => (time: number) => setTimeout(o.resume, time),
  every: (o: FlowOperators) => (delay: number, times?: number) => {
    if (times === 0) return;
    let tick = 0;
    const timer = setInterval(() => {
      o.resume(tick);
      tick = tick + 1;
      if (typeof times !== 'undefined' && tick >= times) clearInterval(timer);
    }, delay);
  },
  debounce: (o: FlowOperators) => (program: Program, delay: number, ...args: any[]) => {
    let timer: any = null;
    let latest: any;
    let hasLatest = false;

    const emit = () => {
      timer = null;
      if (!hasLatest) return;
      hasLatest = false;
      o.resume(latest);
      latest = undefined;
    };

    listen(o, program, args, value => {
      latest = value;
      hasLatest = true;
      if (timer) clearTimeout(timer);
      timer = setTimeout(emit, delay);
    });
  },
  throttle: (o: FlowOperators) => (program: Program, delay: number, ...args: any[]) => {
    let timer: any = null;
    let trailing: any;
    let hasTrailing = false;

    const startWindow = () => {
      timer = setTimeout(() => {
        timer = null;
        if (!hasTrailing) return;
        hasTrailing = false;
        o.resume(trailing);
        trailing = undefined;
        startWindow();
      }, delay);
    };

    listen(o, program, args, value => {
      if (!timer) {
        o.resume(value);
        startWindow();
      } else {
        trailing = value;
        hasTrailing = true;
      }
    });
  },
});

export default Scheduler;
