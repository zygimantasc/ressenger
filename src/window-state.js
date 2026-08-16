/**
 * Remembering where the window was, without trusting what we remembered.
 *
 * Saved bounds go stale in ways that strand the window off-screen: quit while
 * docked to an external monitor, unplug it, reopen. Every path through here
 * ends in bounds that are visible on a display that exists right now.
 */

import fs from 'node:fs';
import path from 'node:path';

export const MIN_WIDTH = 520;
export const MIN_HEIGHT = 400;

/** No x/y: Electron centres the window on the primary display for us. */
export const DEFAULT_BOUNDS = Object.freeze({width: 1100, height: 800});

const isFinitePosition = (value) => typeof value === 'number' && Number.isFinite(value);
const isFiniteSize = (value) => isFinitePosition(value) && value > 0;

/** Do two rectangles share any actual area? Touching edges do not count. */
function overlaps(a, b) {
	return (
		a.x < b.x + b.width &&
		a.x + a.width > b.x &&
		a.y < b.y + b.height &&
		a.y + a.height > b.y
	);
}

/**
 * Reconcile saved bounds against the displays currently attached.
 *
 * @param {unknown} saved Bounds from a previous run, or null.
 * @param {Array<{x: number, y: number, width: number, height: number}>} workAreas
 *   The usable area of each connected display.
 * @returns {{x?: number, y?: number, width: number, height: number}} Bounds
 *   safe to hand to Electron.
 */
export function sanitizeBounds(saved, workAreas) {
	if (!saved || typeof saved !== 'object') {
		return {...DEFAULT_BOUNDS};
	}

	const {x, y, width, height} = saved;
	if (!isFinitePosition(x) || !isFinitePosition(y) || !isFiniteSize(width) || !isFiniteSize(height)) {
		return {...DEFAULT_BOUNDS};
	}

	// Check visibility against the size we saved, not the grown one — a window
	// should not be dragged back on-screen just because we widened it.
	const visible = workAreas.some((workArea) => overlaps({x, y, width, height}, workArea));
	if (!visible) {
		return {...DEFAULT_BOUNDS};
	}

	return {
		x,
		y,
		width: Math.max(width, MIN_WIDTH),
		height: Math.max(height, MIN_HEIGHT),
	};
}

/**
 * Read saved bounds from disk.
 *
 * @param {string} file Path to the state file.
 * @returns {object | null} The parsed bounds, or null if unreadable.
 */
export function readState(file) {
	try {
		return JSON.parse(fs.readFileSync(file, 'utf8'));
	} catch {
		// Absent on first run, truncated if we were killed mid-write. Neither is
		// worth failing a launch over.
		return null;
	}
}

/**
 * Persist bounds to disk. Never throws: losing window position is not a reason
 * to interrupt quitting.
 *
 * @param {string} file Path to the state file.
 * @param {object} bounds The bounds to save.
 */
export function writeState(file, bounds) {
	try {
		fs.mkdirSync(path.dirname(file), {recursive: true});
		fs.writeFileSync(file, JSON.stringify(bounds));
	} catch {}
}
