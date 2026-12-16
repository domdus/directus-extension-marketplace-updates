/**
 * Install, update and upload jobs finish after the HTTP response. Without a record of their
 * failure the Studio polls status until it times out. Kept in memory: a restart clears it.
 */

const TTL_MS = 15 * 60_000;

type JobFailure = { error: string; at: number };

const failures = new Map<string, JobFailure>();

function keysFor(ref: { id?: string | null; folder?: string | null }): string[] {
	const keys: string[] = [];
	if (ref.id) keys.push(`id:${ref.id}`);
	if (ref.folder) keys.push(`folder:${ref.folder}`);
	return keys;
}

function prune(now = Date.now()): void {
	for (const [key, failure] of failures) {
		if (now - failure.at > TTL_MS) failures.delete(key);
	}
}

export function clearJobFailure(ref: { id?: string | null; folder?: string | null }): void {
	for (const key of keysFor(ref)) failures.delete(key);
}

export function recordJobFailure(ref: { id?: string | null; folder?: string | null }, error: unknown): void {
	prune();
	const message = error instanceof Error ? error.message : String(error);
	const failure = { error: message || 'The background job failed', at: Date.now() };
	for (const key of keysFor(ref)) failures.set(key, failure);
}

export function readJobFailure(ref: { id?: string | null; folder?: string | null }): string | null {
	prune();
	for (const key of keysFor(ref)) {
		const failure = failures.get(key);
		if (failure) return failure.error;
	}
	return null;
}
