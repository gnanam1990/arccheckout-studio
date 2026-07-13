import { applyMigrations, testClient } from "./db";

export default async function setup(): Promise<() => Promise<void>> {
  await applyMigrations();
  return async function teardown() {
    await testClient.end();
  };
}
