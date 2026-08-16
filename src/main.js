/**
 * Ressenger — a macOS window around messenger.com.
 *
 * The whole app is one BrowserWindow plus four pieces of wiring: a Dock badge
 * driven by the page title, a close button that hides instead of quitting,
 * links that open in the real browser, and a permission policy that allows
 * calls but not notifications.
 *
 * There is deliberately no preload script and nothing injected into the page.
 */

import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';

import {BrowserWindow, app, nativeImage, screen, session, shell} from 'electron';

import {parseBadgeLabel} from './badge.js';
import {buildMenu} from './menu.js';
import {MIN_HEIGHT, MIN_WIDTH, readState, sanitizeBounds, writeState} from './window-state.js';

const MESSENGER_URL = 'https://www.messenger.com/';

/**
 * Hosts the window is allowed to navigate to itself. Messenger hands off to
 * facebook.com for login, two-factor and checkpoints, so blocking it would
 * lock you out of the app rather than protect you.
 */
const INTERNAL_HOSTS = new Set([
	'messenger.com',
	'www.messenger.com',
	'facebook.com',
	'www.facebook.com',
	'm.facebook.com',
]);

/**
 * Calls need camera and microphone. Notifications are denied on purpose: the
 * Dock badge is the only alert this app has, and letting Messenger's own web
 * notifications through would add banners on top of it.
 */
const ALLOWED_PERMISSIONS = new Set([
	'media',
	'audioCapture',
	'videoCapture',
	'fullscreen',
	'clipboard-sanitized-write',
]);

const stateFile = path.join(app.getPath('userData'), 'window-state.json');
const projectRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * A packaged build gets its icon from the .icns baked in by electron-builder.
 * Running from source does not, so the Dock would show the stock Electron logo
 * during development.
 */
function applyDevelopmentIcon() {
	if (app.isPackaged) {
		return;
	}

	const icon = nativeImage.createFromPath(path.join(projectRoot, 'build', 'icon.png'));
	if (!icon.isEmpty()) {
		app.dock?.setIcon(icon);
	}
}

let mainWindow = null;
let isQuitting = false;

function isInternal(url) {
	try {
		const {protocol, hostname} = new URL(url);
		return (protocol === 'https:' || protocol === 'http:') && INTERNAL_HOSTS.has(hostname);
	} catch {
		return false;
	}
}

function openExternally(url) {
	// Only hand real web URLs to the OS. Anything else (file:, custom schemes)
	// is not something a chat message should be able to launch.
	if (url.startsWith('https://') || url.startsWith('http://')) {
		shell.openExternal(url);
	}
}

function saveWindowState() {
	if (mainWindow && !mainWindow.isDestroyed()) {
		writeState(stateFile, mainWindow.getNormalBounds());
	}
}

function applyPermissionPolicy() {
	const {defaultSession} = session;

	defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
		callback(ALLOWED_PERMISSIONS.has(permission));
	});

	// Some checks are made synchronously and bypass the handler above.
	defaultSession.setPermissionCheckHandler((_webContents, permission) =>
		ALLOWED_PERMISSIONS.has(permission),
	);
}

function createWindow() {
	const workAreas = screen.getAllDisplays().map((display) => display.workArea);
	const bounds = sanitizeBounds(readState(stateFile), workAreas);

	mainWindow = new BrowserWindow({
		...bounds,
		minWidth: MIN_WIDTH,
		minHeight: MIN_HEIGHT,
		title: 'Ressenger',
		show: false,
		webPreferences: {
			// Nothing of ours runs in the renderer, so lock it down completely.
			nodeIntegration: false,
			contextIsolation: true,
			sandbox: true,
			// The point of the app: the window spends most of its life hidden,
			// and Chromium would otherwise throttle Messenger's timers and
			// socket while it is, so the badge would stop updating.
			backgroundThrottling: false,
			spellcheck: true,
		},
	});

	mainWindow.once('ready-to-show', () => mainWindow.show());

	mainWindow.webContents.on('page-title-updated', (_event, title) => {
		app.dock?.setBadge(parseBadgeLabel(title));
	});

	mainWindow.webContents.on('will-navigate', (event, url) => {
		if (!isInternal(url)) {
			event.preventDefault();
			openExternally(url);
		}
	});

	mainWindow.webContents.setWindowOpenHandler(({url}) => {
		// Messenger opens calls in a popup, so internal popups have to work.
		if (isInternal(url)) {
			return {action: 'allow'};
		}

		openExternally(url);
		return {action: 'deny'};
	});

	mainWindow.on('close', (event) => {
		if (isQuitting) {
			return;
		}

		// Closing hides the window and leaves the app running, which is what
		// keeps the badge live. Cmd+Q still quits.
		event.preventDefault();
		saveWindowState();
		mainWindow.hide();
	});

	mainWindow.loadURL(MESSENGER_URL);
}

function showWindow() {
	if (!mainWindow || mainWindow.isDestroyed()) {
		createWindow();
		return;
	}

	mainWindow.show();
	mainWindow.focus();
}

if (app.requestSingleInstanceLock()) {
	// Present a plain Chrome. The default Electron user agent gets Messenger's
	// login flow to treat the app as an unsupported browser.
	const chromeMajor = process.versions.chrome.split('.')[0];
	app.userAgentFallback = `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeMajor}.0.0.0 Safari/537.36`;

	app.on('second-instance', showWindow);
	app.on('activate', showWindow);

	app.on('before-quit', () => {
		isQuitting = true;
		saveWindowState();
	});

	app.on('window-all-closed', () => {
		if (process.platform !== 'darwin') {
			app.quit();
		}
	});

	app.whenReady().then(() => {
		applyDevelopmentIcon();
		applyPermissionPolicy();
		buildMenu();
		createWindow();
	});
} else {
	app.quit();
}
