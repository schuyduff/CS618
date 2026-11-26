import assert from "node:assert/strict";
import mongoose from "mongoose";
import { after, before, describe, it } from "node:test";
import { getRecentMessages, normalizeRoom, parseCommand, saveMessage } from "../services/chatService.js";

const TEST_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/cs618_test";

before(async () => {
  await mongoose.connect(TEST_URI);
  await mongoose.connection.dropCollection("chatmessages").catch(() => {});
});

after(async () => {
  await mongoose.connection.close();
});

describe("chatService", () => {
  it("parses slash commands and ignores plain text", () => {
    assert.deepEqual(parseCommand("/JOIN  Dessert "), { name: "join", args: ["Dessert"] });
    assert.deepEqual(parseCommand("/"), { name: "", args: [] });
    assert.equal(parseCommand("hello /join x"), null);
  });

  it("validates room names", () => {
    assert.equal(normalizeRoom(" Baking_Tips "), "baking_tips");
    assert.throws(() => normalizeRoom(""), { statusCode: 400 });
    assert.throws(() => normalizeRoom("no spaces"), { statusCode: 400 });
    assert.throws(() => normalizeRoom("x".repeat(31)), { statusCode: 400 });
  });

  it("saves messages per room and replays them oldest-first", async () => {
    await assert.rejects(() => saveMessage({ room: "public", username: "a", text: "  " }), { statusCode: 400 });
    await assert.rejects(() => saveMessage({ room: "public", username: "a", text: "x".repeat(501) }), { statusCode: 400 });

    await saveMessage({ room: "public", username: "alice", text: " hi bob " });
    await saveMessage({ room: "public", username: "bob", text: "hi alice" });
    await saveMessage({ room: "dessert", username: "bob", text: "cake?" });

    const pub = await getRecentMessages("public");
    assert.deepEqual(pub.map((m) => [m.username, m.text]), [["alice", "hi bob"], ["bob", "hi alice"]]);
    assert.equal((await getRecentMessages("dessert")).length, 1);
    assert.equal((await getRecentMessages("public", 1))[0].text, "hi alice");
  });
});
