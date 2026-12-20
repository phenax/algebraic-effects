
import { background } from '../../ae-core/src/generic';
import Scheduler, { scheduler } from '../src/Scheduler';

describe('Scheduler', () => {
  describe('waitForNextFrame', () => {
    const program = function *() {
      yield Scheduler.waitForNextFrame();
      return 1;
    };

    it('should skip a frame', done => {
      const now = performance.now();
      scheduler
        .run(program)
        .map(result => {
          expect(result).toBe(1);
          expect(performance.now() - now).toBeGreaterThan(16);
        })
        .fork(done, () => done());
    });
  });

  describe('waitForIdle', () => {
    const logFn = jest.fn();
    const originalRic = window.requestIdleCallback;
    const program = function *() {
      yield Scheduler.waitForIdle();
      return 1;
    };

    beforeEach(() => {
      window.requestIdleCallback = fn => fn(logFn());
    });

    afterEach(() => {
      window.requestIdleCallback = originalRic;
    });

    it('should wait for the next idle time', done => {
      scheduler
        .run(program)
        .map(result => {
          expect(result).toBe(1);
          expect(logFn).toHaveBeenCalledTimes(1);
        })
        .fork(done, () => done());
    });
  });

  describe('waitFor', () => {
    const program = function *() {
      yield Scheduler.waitFor(51);
      return 1;
    };

    it('should wait for timeout', done => {
      const now = performance.now();
      scheduler
        .run(program)
        .map(result => {
          expect(result).toBe(1);
          expect(performance.now() - now).toBeGreaterThan(50);
        })
        .fork(done, () => done());
    });
  });

  describe('every', () => {
    it('should resume once with the first tick in a normal run', done => {
      const program = function *() {
        return yield Scheduler.every(10, 3);
      };

      const now = performance.now();
      scheduler
        .run(program)
        .fork(done, result => {
          expect(result).toBe(0);
          expect(performance.now() - now).toBeGreaterThanOrEqual(10);
          done();
        });
    });

    it('should fork one continuation per tick with multiple continuations', done => {
      const logFn = jest.fn();
      const program = function *() {
        const tick = yield Scheduler.every(10, 3);
        logFn(tick);
        if (logFn.mock.calls.length === 3) {
          expect(logFn.mock.calls.map(x => x[0])).toEqual([0, 1, 2]);
          done();
        }
        return tick;
      };

      scheduler.runMulti(program).fork(done, () => {});
    });

    it('should tick repeatedly when looped in a background program', done => {
      const logFn = jest.fn();
      const ticker = function *() {
        for (let i = 0; i < 3; i++)
          logFn(yield Scheduler.every(10, 1));
      };
      const program = function *() {
        yield background(ticker);
        return 1;
      };

      scheduler.run(program).fork(done, result => {
        expect(result).toBe(1);
        // The background program keeps ticking after the main program returns
        setTimeout(() => {
          expect(logFn.mock.calls).toEqual([[0], [0], [0]]);
          done();
        }, 100);
      });
    });

    it('should not tick when times is 0', done => {
      const logFn = jest.fn();
      const program = function *() {
        logFn(yield Scheduler.every(10, 0));
        return 1;
      };

      scheduler.runMulti(program).fork(() => {}, () => {});
      setTimeout(() => {
        expect(logFn).not.toHaveBeenCalled();
        done();
      }, 100);
    });
  });

  describe('debounce', () => {
    it('should resume once with the latest value after a quiet period', done => {
      const logFn = jest.fn();
      const values = ['a', 'b', 'c', 'd'];
      let index = 0;
      const nextEvent = function *() {
        const i = index++;
        if (i >= values.length) {
          yield Scheduler.waitFor(5000);
          return 'end';
        }
        yield Scheduler.waitFor(10);
        return values[i];
      };
      const program = function *() {
        logFn(yield Scheduler.debounce(nextEvent, 50));
        return 1;
      };

      scheduler.runMulti(program).fork(() => {}, () => {});
      setTimeout(() => {
        expect(logFn.mock.calls).toEqual([['d']]);
        done();
      }, 300);
    });
  });

  describe('throttle', () => {
    it('should emit the first value immediately and then the latest value once per window', done => {
      const logFn = jest.fn();
      const values = ['a', 'b', 'c', 'd', 'e', 'f'];
      let index = 0;
      const nextEvent = function *() {
        const i = index++;
        if (i >= values.length) {
          yield Scheduler.waitFor(5000);
          return 'end';
        }
        yield Scheduler.waitFor(10);
        return values[i];
      };
      const program = function *() {
        logFn(yield Scheduler.throttle(nextEvent, 100));
        return 1;
      };

      scheduler.runMulti(program).fork(() => {}, () => {});
      setTimeout(() => {
        expect(logFn.mock.calls).toEqual([['a'], ['f']]);
        done();
      }, 350);
    });
  });
});
