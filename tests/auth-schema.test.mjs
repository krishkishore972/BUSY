import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

test("every Better Auth model has a Prisma UUID default for adapter-created records", async () => {
  const schema = await readFile(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
  for (const model of ["User", "Session", "Account", "Verification"]) {
    const declaration = schema.match(new RegExp(`model ${model} \\{([\\s\\S]*?)\\n\\}`));
    assert.ok(declaration, `${model} exists`);
    assert.match(
      declaration[1],
      /\bid\s+String\s+@id\s+@default\(uuid\(7\)\)/,
      `${model} needs a Prisma-generated UUID when Better Auth omits id`,
    );
  }
});
