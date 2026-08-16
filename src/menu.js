/**
 * The application menu.
 *
 * This exists mostly for the keyboard shortcuts. Without an Edit menu there is
 * no Cmd+C/Cmd+V inside the web view, which makes the app close to unusable.
 * Everything here is a built-in role; there are no custom commands.
 */

import {Menu, app} from 'electron';

export function buildMenu() {
	const template = [
		{
			label: app.name,
			submenu: [
				{role: 'about'},
				{type: 'separator'},
				{role: 'hide'},
				{role: 'hideOthers'},
				{role: 'unhide'},
				{type: 'separator'},
				{role: 'quit'},
			],
		},
		{
			label: 'Edit',
			submenu: [
				{role: 'undo'},
				{role: 'redo'},
				{type: 'separator'},
				{role: 'cut'},
				{role: 'copy'},
				{role: 'paste'},
				{role: 'pasteAndMatchStyle'},
				{role: 'selectAll'},
			],
		},
		{
			label: 'View',
			submenu: [
				{role: 'reload'},
				{role: 'forceReload'},
				{role: 'toggleDevTools'},
				{type: 'separator'},
				{role: 'resetZoom'},
				{role: 'zoomIn'},
				{role: 'zoomOut'},
				{type: 'separator'},
				{role: 'togglefullscreen'},
			],
		},
		{
			label: 'Window',
			submenu: [
				{role: 'minimize'},
				{role: 'zoom'},
				{type: 'separator'},
				// Routed through the window's own close handler, which hides
				// rather than quits. See main.js.
				{role: 'close'},
				{role: 'front'},
			],
		},
	];

	Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
