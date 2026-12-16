import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { clearJobFailure, readJobFailure, recordJobFailure } from './jobs';
import { assertExtensionsWritable, extensionsWriteError } from './fs-local';

test('a failed job is readable by id and by folder until cleared', () => {
	recordJobFailure({ id: 'ext-1', folder: 'my-ext' }, new Error('EROFS, read-only'));
	assert.equal(readJobFailure({ id: 'ext-1' }), 'EROFS, read-only');
	assert.equal(readJobFailure({ folder: 'my-ext' }), 'EROFS, read-only');
	assert.equal(readJobFailure({ id: 'other' }), null);
	clearJobFailure({ id: 'ext-1', folder: 'my-ext' });
	assert.equal(readJobFailure({ id: 'ext-1' }), null);
	assert.equal(readJobFailure({ folder: 'my-ext' }), null);
});

test('writable extensions folder passes and leaves no probe behind', () => {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eu-writable-'));
	try {
		assert.equal(extensionsWriteError({ EXTENSIONS_PATH: root }), null);
		assert.deepEqual(fs.readdirSync(root), []);
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});

test('non-writable extensions folder is rejected with a clear message', { skip: process.getuid?.() === 0 }, () => {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eu-readonly-'));
	fs.chmodSync(root, 0o555);
	try {
		assert.match(extensionsWriteError({ EXTENSIONS_PATH: root }) || '', /no write permission/);
		assert.throws(
			() => assertExtensionsWritable({ EXTENSIONS_PATH: root }),
			(error: any) => error.status === 400 && error.extensions?.code === 'EXTENSIONS_READ_ONLY',
		);
	} finally {
		fs.chmodSync(root, 0o755);
		fs.rmSync(root, { recursive: true, force: true });
	}
});
