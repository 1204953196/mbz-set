import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { sha256Hex } from "@/utils/sha256";

const encoder = new TextEncoder();
const nodeDigest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

it.each(["", "abc", "码帮智 · Transformer 训练原理", "x".repeat(55), "y".repeat(56), "z".repeat(64), "a".repeat(1000)]
)("纯 JS SHA-256 与 Node 计算结果一致（%#）", text => {
  expect(sha256Hex(encoder.encode(text))).toBe(nodeDigest(encoder.encode(text)));
});

it("纯 JS SHA-256 能处理覆盖所有字节值的输入", () => {
  const bytes = Uint8Array.from({ length: 256 }, (_, index) => index);
  expect(sha256Hex(bytes)).toBe(nodeDigest(bytes));
});
