import { expect, it } from 'vitest';
import { glide, resting, type Motion } from './glide';
import { SPEED } from './walk';

const still = (x: number, y = 0): Motion => ({ x, y, vx: 0, vy: 0 });
/** Follows somebody walking right whose place arrives every `every` milliseconds, at 60 pictures a second. */
function follow(every: number, seconds: number) {
  let motion = still(0);
  const speeds: number[] = [],
    behind: number[] = [];
  for (let ms = 0; ms < seconds * 1000; ms += 1000 / 60) {
    const heard = Math.floor(ms / every) * every;
    motion = glide(motion, { x: (SPEED * heard) / 1000, y: 0 }, 1000 / 60);
    speeds.push(motion.vx);
    behind.push((SPEED * ms) / 1000 - motion.x);
  }
  return { motion, speeds, behind };
}

it('starts and stops gently instead of at once', () => {
  const first = glide(still(0), { x: 300, y: 0 }, 16);
  expect(first.x).toBeGreaterThan(0);
  expect(first.x).toBeLessThan(10);
});
it('turns steps that arrive in jumps into an even walk, a fraction of a second behind', () => {
  const { speeds, behind } = follow(50, 2),
    later = speeds.slice(60);
  expect(Math.min(...later)).toBeGreaterThan(SPEED * 0.75);
  expect(Math.max(...later)).toBeLessThan(SPEED * 1.25);
  expect(Math.max(...behind)).toBeLessThan(SPEED * 0.2);
});
it('comes to rest exactly on the place, without going past it', () => {
  let { motion } = follow(50, 1);
  const to = { x: motion.x + 30, y: 0 };
  let farthest = 0,
    ms = 0;
  for (; !resting(motion, to) && ms < 2000; ms += 16) {
    motion = glide(motion, to, 16);
    farthest = Math.max(farthest, motion.x);
  }
  expect(ms).toBeLessThan(700);
  expect(farthest).toBeLessThan(to.x + 0.5);
  expect(motion).toEqual({ ...to, vx: 0, vy: 0 });
});
it('does the same however many pictures a second there are', () => {
  const run = (step: number) => {
    let motion = still(0);
    for (let ms = 0; ms < 240; ms += step) motion = glide(motion, { x: 200, y: 80 }, step);
    return motion;
  };
  expect(run(8).x).toBeCloseTo(run(40).x, 5);
});
