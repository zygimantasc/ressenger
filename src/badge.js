/**
 * Turning Messenger's page title into a Dock badge.
 *
 * Messenger puts the unread count at the front of the document title:
 *
 *   Messenger                    → nothing unread
 *   (3) Messenger                → three unread conversations
 *   (1) Žygimantas • Messenger   → one unread, with a chat open
 *   (9+) Messenger               → more than it cares to count
 *
 * We read that instead of scraping the DOM. The title is a stable, public
 * thing; the class names on Messenger's conversation list are not, and they
 * get reshuffled every redesign.
 */

const UNREAD_PREFIX = /^\s*\((\d+\+?)\)\s/;

/**
 * Extract the Dock badge text from a page title.
 *
 * @param {unknown} title The current page title.
 * @returns {string} The badge text ('3', '9+'), or '' for no badge.
 */
export function parseBadgeLabel(title) {
	if (typeof title !== 'string') {
		return '';
	}

	const match = UNREAD_PREFIX.exec(title);
	if (!match) {
		return '';
	}

	const label = match[1];

	// '(0)' is not a title Messenger is known to produce, but a zero badge
	// would be a lie either way.
	if (label === '0') {
		return '';
	}

	return label;
}
