import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { itemNoteSchema } from "../lib/validations/item-notes.ts";
import { addItemNote, ItemNoteError } from "../lib/items/add-note.ts";
import { submitItemNote } from "../lib/items/submit-note.ts";
import { readItemTimeline } from "../lib/items/read-timeline.ts";

const actor = { id: randomUUID(), role: "STAFF", isActive: true };
const input = { itemId: randomUUID(), noteId: randomUUID(), noteText: " Check packaging.\nKeep dry. " };
function form(extra = {}) {
  const data = new FormData();
  for (const [field, value] of Object.entries({ ...input, ...extra })) data.set(field, value);
  return data;
}

test("note schema trims, preserves internal lines/plain text and rejects blank/oversized/forged shapes", () => {
  assert.equal(itemNoteSchema.parse(input).noteText, "Check packaging.\nKeep dry.");
  assert.equal(itemNoteSchema.parse({ ...input, noteText: "<script>alert(1)</script>" }).noteText, "<script>alert(1)</script>");
  assert.equal(itemNoteSchema.safeParse({ ...input, noteText: "x".repeat(2000) }).success, true);
  for (const extra of [{ noteText: "" }, { noteText: "\n \t" }, { noteText: "x".repeat(2001) },
    { noteText: 1 }, { itemId: "bad" }, { noteId: "bad" }, { actorId: actor.id }, { kind: "CREATED" }]) {
    assert.equal(itemNoteSchema.safeParse({ ...input, ...extra }).success, false);
  }
});

test("notes deny anonymous/inactive/unknown-role callers before insertion", async () => {
  for (const user of [null, { ...actor, isActive: false }, { ...actor, role: "UNKNOWN" }]) {
    const state = await submitItemNote(form(), {
      getActor: async () => user, addNote: async () => assert.fail("Unauthorized note"), nextNoteId: randomUUID,
    });
    assert.match(state.error, /active staff or manager/);
    assert.equal(state.values.noteId, input.noteId);
  }
});

test("staff and managers append with session identity, ignoring forged authors/kinds/timestamps", async () => {
  for (const role of ["STAFF", "MANAGER"]) {
    const nextId = randomUUID();
    const state = await submitItemNote(form({ actorId: "forged", kind: "CREATED", createdAt: "forged" }), {
      getActor: async () => ({ ...actor, role }),
      addNote: async (actorId, values) => {
        assert.equal(actorId, actor.id);
        assert.deepEqual(values, itemNoteSchema.parse(input));
        return { id: values.noteId, itemId: values.itemId, replayed: false };
      }, nextNoteId: () => nextId,
    });
    assert.equal(state.savedItemId, input.itemId);
    assert.equal(state.values.noteId, nextId);
    assert.equal(state.values.noteText, "");
    assert.equal(state.message, "Note added permanently.");
  }
});

test("note validation preserves failed input/key and does not call writer", async () => {
  const state = await submitItemNote(form({ noteText: " \n ", itemId: "bad" }), {
    getActor: async () => actor, addNote: async () => assert.fail("Invalid note"), nextNoteId: randomUUID,
  });
  assert.ok(state.errors.noteText);
  assert.ok(state.errors.itemId);
  assert.equal(state.values.noteText, " \n ");
  assert.equal(state.values.noteId, input.noteId);
  assert.equal(state.savedItemId, undefined);
});

test("note replay is explicit and domain failures retain the original request", async () => {
  const state = await submitItemNote(form(), {
    getActor: async () => actor,
    addNote: async () => ({ id: input.noteId, itemId: input.itemId, replayed: true }), nextNoteId: randomUUID,
  });
  assert.match(state.message, /already added/);
  for (const code of ["AUTH", "NOT_FOUND", "CONFLICT"]) {
    const rejected = await submitItemNote(form(), {
      getActor: async () => actor, addNote: async () => { throw new ItemNoteError(code); }, nextNoteId: randomUUID,
    });
    assert.ok(rejected.error);
    assert.deepEqual(rejected.values, input);
    assert.equal(rejected.savedItemId, undefined);
  }
});

test("unknown note/session errors preserve retry identity and sanitize logs", async (t) => {
  const logger = t.mock.method(console, "error", () => {});
  for (const sessionFails of [false, true]) {
    const state = await submitItemNote(form(), {
      getActor: async () => { if (sessionFails) throw new Error("private-secret"); return actor; },
      addNote: async () => { throw Object.assign(new Error("private-secret"), { code: "P2021" }); }, nextNoteId: randomUUID,
    });
    assert.match(state.error, /same form/);
    assert.equal(state.values.noteId, input.noteId);
    assert.ok(!JSON.stringify(state).includes("private-secret"));
  }
  assert.deepEqual(logger.mock.calls.map((call) => call.arguments), [
    ["[item-notes] Unexpected submission failure", { stage: "insert", code: "P2021" }],
    ["[item-notes] Unexpected submission failure", { stage: "session", code: undefined }],
  ]);
});

test("note service validates before DB access and bounds safe retries", async () => {
  await assert.rejects(() => addItemNote({ $transaction: () => assert.fail("Invalid input touched DB") },
    actor.id, { ...input, noteText: "" }));
  for (const code of ["P2002", "P2034"]) {
    let calls = 0;
    const db = { $transaction: async () => {
      calls++;
      if (calls < 3) throw Object.assign(new Error("retry"), { code });
      return { id: input.noteId, itemId: input.itemId, replayed: false };
    } };
    assert.equal((await addItemNote(db, actor.id, input)).id, input.noteId);
    assert.equal(calls, 3);
    calls = 0;
    db.$transaction = async () => { calls++; throw Object.assign(new Error("exhausted"), { code }); };
    await assert.rejects(() => addItemNote(db, actor.id, input), /exhausted/);
    assert.equal(calls, 3);
  }
  let calls = 0;
  await assert.rejects(() => addItemNote({ $transaction: async () => {
    calls++; throw new Error("Uncertain network outcome");
  } }, actor.id, input), /Uncertain network/);
  assert.equal(calls, 1);
});

test("shared timeline query is scoped, bounded and consistently ordered", async () => {
  const calls = [];
  const tx = { itemEvent: {
    count: async (args) => { calls.push(["count", args]); return 22; },
    findMany: async (args) => { calls.push(["rows", args]); return [{ id: "note" }]; },
  } };
  const page = await readItemTimeline(tx, input.itemId, 2);
  assert.equal(page.total, 22);
  assert.equal(page.page, 2);
  assert.equal(page.totalPages, 2);
  assert.deepEqual(calls, [
    ["count", { where: { itemId: input.itemId } }],
    ["rows", { where: { itemId: input.itemId }, skip: 20, take: 20,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }], include: { actor: { select: { name: true } } } }],
  ]);
});
