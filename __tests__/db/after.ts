// Every file opens a pool of its own. Closed here, or together they use up the
// hundred connections PostgreSQL allows.
afterAll(async () => {
  await (globalThis as { __prisma?: { $disconnect(): Promise<void> } }).__prisma?.$disconnect();
});
export {};
