/**
 * Render build/icon.svg to build/icon.png and build/icon.icns.
 *
 *   npx electron scripts/make-icon.js
 *
 * Rendering goes through Electron's own Chromium rather than a command line
 * tool, because the obvious macOS option — `qlmanage -t` — composites
 * thumbnails onto an opaque white background. That silently turns the
 * transparent margin around the icon into a white plate, which is invisible in
 * an image viewer and glaringly obvious in the Dock.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';

import {BrowserWindow, app} from 'electron';

const SIZE = 1024;
const ICONSET_SIZES = [16, 32, 128, 256, 512];

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const buildDirectory = path.join(root, 'build');
const svgPath = path.join(buildDirectory, 'icon.svg');
const pngPath = path.join(buildDirectory, 'icon.png');
const icnsPath = path.join(buildDirectory, 'icon.icns');

async function renderPng() {
	const window = new BrowserWindow({
		width: SIZE,
		height: SIZE,
		show: false,
		frame: false,
		transparent: true,
		backgroundColor: '#00000000',
		useContentSize: true,
		webPreferences: {offscreen: true},
	});

	const svg = fs.readFileSync(svgPath, 'utf8');
	const html = `<html><body style="margin:0;background:transparent">${svg}</body></html>`;
	await window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

	// Offscreen windows render on their own schedule; wait for real paint
	// output rather than capturing an empty frame.
	await new Promise((resolve) => {
		window.webContents.once('paint', resolve);
		setTimeout(resolve, 2000);
	});

	// capturePage works in device pixels, so on a Retina display this comes
	// back at 2048. Normalise before writing.
	const image = (await window.webContents.capturePage()).resize({width: SIZE, height: SIZE});

	const {width, height} = image.getSize();
	if (width !== SIZE || height !== SIZE || image.isEmpty()) {
		throw new Error(`Unexpected capture: ${width}x${height}, empty=${image.isEmpty()}`);
	}

	// The corners must be fully transparent. If they are not, we have baked a
	// background plate into the icon. Bitmap is BGRA, so byte 3 is alpha.
	const alpha = image.toBitmap()[3];
	if (alpha !== 0) {
		throw new Error(`Top-left pixel is not transparent (alpha=${alpha})`);
	}

	fs.writeFileSync(pngPath, image.toPNG());
	window.destroy();
}

function buildIcns() {
	const iconset = path.join(buildDirectory, 'icon.iconset');
	fs.rmSync(iconset, {recursive: true, force: true});
	fs.mkdirSync(iconset, {recursive: true});

	for (const size of ICONSET_SIZES) {
		for (const [suffix, pixels] of [['', size], ['@2x', size * 2]]) {
			execFileSync('sips', [
				'-z', String(pixels), String(pixels),
				pngPath,
				'--out', path.join(iconset, `icon_${size}x${size}${suffix}.png`),
			], {stdio: 'ignore'});
		}
	}

	execFileSync('iconutil', ['-c', 'icns', iconset, '-o', icnsPath]);
	fs.rmSync(iconset, {recursive: true, force: true});
}

app.whenReady()
	.then(async () => {
		await renderPng();
		buildIcns();
		console.log(`Wrote ${path.relative(root, pngPath)} and ${path.relative(root, icnsPath)}`);
		app.exit(0);
	})
	.catch((error) => {
		console.error(error);
		app.exit(1);
	});
