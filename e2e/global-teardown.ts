import { cleanup } from "./cleanup";

export default async function globalTeardown() {
  await cleanup();
}
