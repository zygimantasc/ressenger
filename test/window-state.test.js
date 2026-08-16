import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
	DEFAULT_BOUNDS,
	MIN_HEIGHT,
	MIN_WIDTH,
	readState,
	sanitizeBounds,
	writeState,
} from '../src/window-state.js';

const laptop = {x: 0, y: 25, width: 1512, height: 945};
const external = {x: 1512, y: 0, width: 2560, height: 1415};

test('no saved state falls back to the defaults', () => {
	assert.deepEqual(sanitizeBounds(null, [laptop]), DEFAULT_BOUNDS);
	assert.deepEqual(sanitizeBounds(undefined, [laptop]), DEFAULT_BOUNDS);
});

test('bounds sitting on a connected display are kept as they are', () => {
	const saved = {x: 100, y: 100, width: 1100, height: 800};
	assert.deepEqual(sanitizeBounds(saved, [laptop]), saved);
});

test('bounds on a second display are kept', () => {
	const saved = {x: 1600, y: 200, width: 1100, height: 800};
	assert.deepEqual(sanitizeBounds(saved, [laptop, external]), saved);
});

// The case this function exists for: quit while docked to a big external
// monitor, unplug it, reopen on the laptop. The saved position is now in dead
// space and the window would open where nobody can reach it.
test('bounds on a disconnected display fall back to the defaults', () => {
	const saved = {x: 1600, y: 200, width: 1100, height: 800};
	assert.deepEqual(sanitizeBounds(saved, [laptop]), DEFAULT_BOUNDS);
});

test('a window hanging off the edge is kept as long as it overlaps', () => {
	const saved = {x: 1400, y: 100, width: 1100, height: 800};
	assert.deepEqual(sanitizeBounds(saved, [laptop]), saved);
});

test('a window touching a display only at its edge is treated as off-screen', () => {
	const saved = {x: 1512, y: 100, width: 1100, height: 800};
	assert.deepEqual(sanitizeBounds(saved, [laptop]), DEFAULT_BOUNDS);
});

test('an unusably small window is grown, keeping its position', () => {
	const saved = {x: 120, y: 140, width: 60, height: 40};
	assert.deepEqual(sanitizeBounds(saved, [laptop]), {
		x: 120,
		y: 140,
		width: MIN_WIDTH,
		height: MIN_HEIGHT,
	});
});

test('malformed bounds fall back to the defaults', () => {
	assert.deepEqual(sanitizeBounds({}, [laptop]), DEFAULT_BOUNDS);
	assert.deepEqual(sanitizeBounds('nope', [laptop]), DEFAULT_BOUNDS);
	assert.deepEqual(
		sanitizeBounds({x: 0, y: 0, width: Number.NaN, height: 800}, [laptop]),
		DEFAULT_BOUNDS,
	);
	assert.deepEqual(
		sanitizeBounds({x: '10', y: 0, width: 1100, height: 800}, [laptop]),
		DEFAULT_BOUNDS,
	);
	assert.deepEqual(
		sanitizeBounds({x: 0, y: 0, width: -1100, height: 800}, [laptop]),
		DEFAULT_BOUNDS,
	);
});

test('having no displays at all falls back to the defaults', () => {
	assert.deepEqual(sanitizeBounds({x: 0, y: 0, width: 1100, height: 800}, []), DEFAULT_BOUNDS);
});

test('state survives a write/read round trip', (t) => {
	const file = path.join(
		fs.mkdtempSync(path.join(os.tmpdir(), 'ressenger-')),
		'window-state.json',
	);
	t.after(() => fs.rmSync(path.dirname(file), {recursive: true, force: true}));

	const bounds = {x: 10, y: 20, width: 1100, height: 800};
	writeState(file, bounds);
	assert.deepEqual(readState(file), bounds);
});

test('writing state creates the directory if it is missing', (t) => {
	const directory = path.join(os.tmpdir(), `ressenger-${process.pid}-nested`, 'deep');
	t.after(() => fs.rmSync(path.dirname(directory), {recursive: true, force: true}));

	const file = path.join(directory, 'window-state.json');
	writeState(file, {x: 1, y: 2, width: 1100, height: 800});
	assert.equal(readState(file).width, 1100);
});

// A half-written file must not stop the app from launching.
test('a missing or corrupt state file reads as null', (t) => {
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ressenger-'));
	t.after(() => fs.rmSync(directory, {recursive: true, force: true}));

	assert.equal(readState(path.join(directory, 'absent.json')), null);

	const corrupt = path.join(directory, 'corrupt.json');
	fs.writeFileSync(corrupt, '{"x": 10, "y":');
	assert.equal(readState(corrupt), null);
});

test('writing state never throws, even to an unwritable path', () => {
	assert.doesNotThrow(() => {
		writeState('/dev/null/nope/window-state.json', {x: 0, y: 0, width: 1100, height: 800});
	});
});
