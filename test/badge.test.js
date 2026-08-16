import test from 'node:test';
import assert from 'node:assert/strict';

import {parseBadgeLabel} from '../src/badge.js';

test('no unread messages produces an empty badge', () => {
	assert.equal(parseBadgeLabel('Messenger'), '');
});

test('reads the unread count out of the title', () => {
	assert.equal(parseBadgeLabel('(3) Messenger'), '3');
	assert.equal(parseBadgeLabel('(12) Messenger'), '12');
});

test('reads the count when a conversation is open', () => {
	assert.equal(parseBadgeLabel('(1) Žygimantas • Messenger'), '1');
});

test('an open conversation with nothing unread has no badge', () => {
	assert.equal(parseBadgeLabel('Žygimantas • Messenger'), '');
});

test('preserves the overflow marker instead of rounding it off', () => {
	assert.equal(parseBadgeLabel('(9+) Messenger'), '9+');
	assert.equal(parseBadgeLabel('(99+) Messenger'), '99+');
});

test('an explicit zero clears the badge', () => {
	assert.equal(parseBadgeLabel('(0) Messenger'), '');
});

test('tolerates leading whitespace', () => {
	assert.equal(parseBadgeLabel('  (2) Messenger'), '2');
});

// Messenger owns this title and can change it whenever it likes. Anything we
// do not recognise must clear the badge rather than freeze a stale count.
test('unrecognised titles clear the badge', () => {
	assert.equal(parseBadgeLabel(''), '');
	assert.equal(parseBadgeLabel('Facebook'), '');
	assert.equal(parseBadgeLabel('(abc) Messenger'), '');
	assert.equal(parseBadgeLabel('3) Messenger'), '');
	assert.equal(parseBadgeLabel('Log in to Messenger'), '');
});

test('survives a missing or non-string title', () => {
	assert.equal(parseBadgeLabel(undefined), '');
	assert.equal(parseBadgeLabel(null), '');
	assert.equal(parseBadgeLabel(42), '');
});
