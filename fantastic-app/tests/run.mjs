// Direct imports avoid Node's subprocess-based --test isolation, which some school
// sandboxes prohibit. node:test still reports failures and sets the exit code.
await import('./physics.test.mjs');
await import('./scene.test.mjs');
await import('./ui.test.mjs');
await import('./analyser.test.mjs');
await import('./howitworks.test.mjs');
await import('./library.test.mjs');
await import('./server.test.mjs');
