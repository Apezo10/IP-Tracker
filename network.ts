import { describe, expect, it } from "vitest";
import { defaultPorts } from "./adapters.js";

describe("scanner defaults", () => {
  it("uses a small transparent default port list", () => {
    expect(defaultPorts).toContain(22);
    expect(defaultPorts).toContain(443);
    expect(defaultPorts.length).toBeLessThanOrEqual(20);
  });
});
