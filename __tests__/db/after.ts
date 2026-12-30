// Every file opens a pool of its own. Closed here, or together they use up the
// hundred connections PostgreSQL allows.
afterAll(async () => {
  await (globalThis as { prisma?: { $disconnect(): Promise<void> } }).prisma?.$disconnect();
});
export {};
