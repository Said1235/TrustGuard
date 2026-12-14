// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";

describe("SEC: malformed URL encoding never reaches the router as a 500", () => {
  const call = (path: string) => proxy(new NextRequest(`http://localhost${path}`));
  it("answers 400 for a malformed %-escape", () => {
    expect(call("/review/0xabc/%E0%A4%A").status).toBe(400);
    expect(call("/review/%E0%A4%A/x").status).toBe(400);
  });
  it("lets well-formed paths through", () => {
    expect(call("/review/0xabc/ok%20x").headers.get("x-middleware-next")).toBe("1");
    expect(call("/review/0xabc/rg-1").headers.get("x-middleware-next")).toBe("1");
  });
});
