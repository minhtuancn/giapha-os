const url = process.env.TEST_DATABASE_URL;
if (!url || !/_test(\?|$)/.test(url)) {
  throw new Error("Set TEST_DATABASE_URL to a throwaway database whose name ends in _test");
}
// Imported for its side effect: the tests delete data, so never use DATABASE_URL.
export {};
