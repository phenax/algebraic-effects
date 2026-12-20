"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports["default"] = exports.scheduler = void 0;

var _core = require("@algebraic-effects/core");

function _toConsumableArray(arr) { return _arrayWithoutHoles(arr) || _iterableToArray(arr) || _nonIterableSpread(); }

function _nonIterableSpread() { throw new TypeError("Invalid attempt to spread non-iterable instance"); }

function _iterableToArray(iter) { if (Symbol.iterator in Object(iter) || Object.prototype.toString.call(iter) === "[object Arguments]") return Array.from(iter); }

function _arrayWithoutHoles(arr) { if (Array.isArray(arr)) { for (var i = 0, arr2 = new Array(arr.length); i < arr.length; i++) { arr2[i] = arr[i]; } return arr2; } }

var raf = window.requestAnimationFrame || function (fn) {
  return setTimeout(fn, 16);
};

var getRic = function getRic() {
  return window.requestIdleCallback || raf;
};

;
var Scheduler = (0, _core.createEffect)('Scheduler', {
  waitForNextFrame: (0, _core.func)(),
  waitForIdle: (0, _core.func)(['?options']),
  waitFor: (0, _core.func)(['delay']),
  every: (0, _core.func)(['delay', '?times'], 'number', {
    isMulti: true
  }),
  debounce: (0, _core.func)(['generator ...a b', 'delay', '...a'], 'b', {
    isMulti: true
  }),
  throttle: (0, _core.func)(['generator ...a b', 'delay', '...a'], 'b', {
    isMulti: true
  })
});

var listen = function listen(o, program, args, onValue) {
  var next = function next() {
    o.call.apply(null, [program].concat(_toConsumableArray(args))).fork(o.throwError, function (value) {
      onValue(value);
      next();
    });
  };

  next();
};

var scheduler = Scheduler.handler({
  waitForNextFrame: function waitForNextFrame(o) {
    return function () {
      return raf(o.resume);
    };
  },
  waitForIdle: function waitForIdle(o) {
    return function (options) {
      return getRic()(o.resume, options);
    };
  },
  waitFor: function waitFor(o) {
    return function (time) {
      return setTimeout(o.resume, time);
    };
  },
  every: function every(o) {
    return function (delay, times) {
      if (times === 0) return;
      var tick = 0;
      var timer = setInterval(function () {
        o.resume(tick);
        tick = tick + 1;
        if (typeof times !== 'undefined' && tick >= times) clearInterval(timer);
      }, delay);
    };
  },
  debounce: function debounce(o) {
    return function (program, delay) {
      var timer = null;
      var latest;
      var hasLatest = false;

      var emit = function emit() {
        timer = null;
        if (!hasLatest) return;
        hasLatest = false;
        o.resume(latest);
        latest = undefined;
      };

      for (var _len = arguments.length, args = new Array(_len > 2 ? _len - 2 : 0), _key = 2; _key < _len; _key++) {
        args[_key - 2] = arguments[_key];
      }

      listen(o, program, args, function (value) {
        latest = value;
        hasLatest = true;
        if (timer) clearTimeout(timer);
        timer = setTimeout(emit, delay);
      });
    };
  },
  throttle: function throttle(o) {
    return function (program, delay) {
      var timer = null;
      var trailing;
      var hasTrailing = false;

      var startWindow = function startWindow() {
        timer = setTimeout(function () {
          timer = null;
          if (!hasTrailing) return;
          hasTrailing = false;
          o.resume(trailing);
          trailing = undefined;
          startWindow();
        }, delay);
      };

      for (var _len2 = arguments.length, args = new Array(_len2 > 2 ? _len2 - 2 : 0), _key2 = 2; _key2 < _len2; _key2++) {
        args[_key2 - 2] = arguments[_key2];
      }

      listen(o, program, args, function (value) {
        if (!timer) {
          o.resume(value);
          startWindow();
        } else {
          trailing = value;
          hasTrailing = true;
        }
      });
    };
  }
});
exports.scheduler = scheduler;
var _default = Scheduler;
exports["default"] = _default;