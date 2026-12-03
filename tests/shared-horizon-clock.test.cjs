const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(process.argv[2] || path.join(__dirname, '../event-horizon/scene-clock.js'), 'utf8');
const period = 64.1 * 86400;
const epoch = Date.parse('2026-11-19T00:00:00Z');
const now = epoch + 14 * 86400000;
function launch(start, physical = true) {
  const window = {
    EventHorizonPhysicalSystem: {plannedPlanets: [{name:'VERDANT',keplerPeriodSeconds:period}]},
    EventHorizonRebuild: {state: () => ({planets:[{name:'VERDANT',period:physical ? period : 287.3878}]}), nextHeroPass: t => t + 1000},
    ...(physical ? {EventHorizonNBody: {estimate: () => ({periodSeconds:period})}} : {})
  };
  class ClockDate extends Date { static now() { return start; } }
  const context = {window, Date: ClockDate};
  Object.defineProperty(context, 'localStorage', {get() { throw new Error('Live clock must not access localStorage'); }});
  vm.runInNewContext(source, context);
  return window.EventHorizonSceneClock;
}
const a = launch(now), b = launch(now + 60000);
assert.equal(a.snapshot(now).mode, 'REAL');
assert.equal(a.snapshot(now).rate, 1);
assert.equal(a.simSeconds(now), 14 * 86400);
assert.equal(a.visualTime(now), a.simSeconds(now));
assert.equal(a.visualTime(now + 60000), b.visualTime(now + 60000));
assert.equal(a.snapshot(now).simulatedDateISO, new Date(now).toISOString());
a.setMode('WALL', now);
assert.equal(a.simSeconds(now + 10000), a.simSeconds(now) + 50);
assert.equal(b.snapshot(now + 10000).rate, 1);
a.setMode('REAL', now + 10000);
assert.equal(a.simSeconds(now + 10000), b.simSeconds(now + 10000));
a.setPaused(true, now);
assert.equal(a.simSeconds(now + 20000), a.simSeconds(now));
a.setPaused(false, now + 20000);
assert.equal(a.simSeconds(now + 20000), b.simSeconds(now + 20000));
a.jumpToNextPass(now);
assert.equal(a.snapshot(now).mode, 'CUSTOM');
assert.equal(a.simSeconds(now), b.simSeconds(now) + 1000);
a.reset(now);
assert.equal(a.simSeconds(now), b.simSeconds(now));
a.setRate(3, now);
assert.equal(a.simSeconds(now + 1000), b.simSeconds(now) + 3);
assert.equal(launch(now + 1000).simSeconds(now + 1000), b.simSeconds(now + 1000));
const legacy = launch(now, false);
assert.ok(Math.abs(legacy.visualTime(now + period*1000) - legacy.visualTime(now) - 287.3878) < 1e-9);
console.log('Shared clock: cross-session UTC, 1x rate, legacy storage isolation, developer controls, pause/resume, jump/reset and legacy renderer checks passed.');
