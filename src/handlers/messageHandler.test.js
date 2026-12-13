import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import sharp from "sharp";
import { createModerationStore } from "../database/moderationStore.js";
import { loadCommands } from "../lib/commandLoader.js";
import { convertImageToSticker, convertStickerToPng } from "../lib/media.js";
import { handleMessage } from "./messageHandler.js";

function createSocket() {
    const sentMessages = [];
    return {
        sentMessages,
        sendMessage: async (jid, payload) => sentMessages.push({ jid, ...payload })
    };
}

function createGroupSocket({ actorAdmin = true, botAdmin = true } = {}) {
    const socket = createSocket();
    const groupJid = "120000000000000000@g.us";
    const actorJid = "254700000001@s.whatsapp.net";
    const botJid = "254700000002@s.whatsapp.net";
    const targetJid = "254700000003@s.whatsapp.net";
    const participantActions = [];

    socket.user = { id: botJid };
    socket.groupMetadata = async () => ({
        subject: "Test group",
        participants: [
            { id: actorJid, admin: actorAdmin ? "admin" : null },
            { id: botJid, admin: botAdmin ? "admin" : null },
            { id: targetJid, admin: null }
        ]
    });
    socket.groupParticipantsUpdate = async (...args) => {
        participantActions.push(args);
        return [{ status: "200" }];
    };

    return { socket, groupJid, actorJid, targetJid, participantActions };
}

test("command loader registers the requested feature set", async () => {
    const commands = await loadCommands();
    const requiredCommands = [
        "menu", "ping", "owner", "runtime", "help", "info",
        "kick", "add", "promote", "demote", "tagall", "hidetag",
        "groupinfo", "setname", "setdesc",
        "calculator", "weather", "translate", "sticker", "toimage", "reverse", "geturl",
        "warn", "mute", "unmute", "ban", "antibadword", "antilink",
        "restart", "shutdown", "broadcast", "setprefix", "mode"
    ];

    for (const command of requiredCommands) {
        assert.ok(commands.has(command), `Missing command: ${command}`);
    }
});

test("responds to the registered basic commands", async () => {
    const socket = createSocket();
    const commandNames = ["menu", "ping", "owner", "runtime", "help", "info"];

    for (const command of commandNames) {
        await handleMessage(socket, {
            key: { remoteJid: "12345@s.whatsapp.net" },
            message: { conversation: `!${command}` }
        });
    }

    assert.equal(socket.sentMessages.length, commandNames.length);
    assert.match(socket.sentMessages[1].text, /EN\. XMD is active/);
    assert.match(socket.sentMessages[0].text, /!ping/);
    assert.match(socket.sentMessages[2].text, /Developer: Enock/);
    assert.match(socket.sentMessages[3].text, /Runtime/);
    assert.match(socket.sentMessages[4].text, /!help ping/);
    assert.match(socket.sentMessages[5].text, /Enock Xtreme Multi-Device/);
});

test("help resolves a command by name or alias", async () => {
    const socket = createSocket();

    for (const command of ["help ping", "h about"]) {
        await handleMessage(socket, {
            key: { remoteJid: "12345@s.whatsapp.net" },
            message: { conversation: `!${command}` }
        });
    }

    assert.match(socket.sentMessages[0].text, /Check whether EN\. XMD is active/);
    assert.match(socket.sentMessages[1].text, /INFO/);
    assert.match(socket.sentMessages[1].text, /Aliases: !about/);
});

test("handles wrapped extended text and media captions", async () => {
    const socket = createSocket();
    const messages = [
        { ephemeralMessage: { message: { extendedTextMessage: { text: "!ping" } } } },
        { imageMessage: { caption: "!ping" } },
        { videoMessage: { caption: "!ping" } }
    ];

    for (const message of messages) {
        await handleMessage(socket, {
            key: { remoteJid: "12345@s.whatsapp.net" },
            message
        });
    }

    assert.equal(socket.sentMessages.length, 3);
    assert.ok(socket.sentMessages.every(({ text }) => text.includes("EN. XMD is active")));
});

test("ignores self, status, non-command, and empty command messages", async () => {
    const socket = createSocket();
    const messages = [
        { key: { remoteJid: "12345@s.whatsapp.net", fromMe: true }, message: { conversation: "!ping" } },
        { key: { remoteJid: "status@broadcast" }, message: { conversation: "!ping" } },
        { key: { remoteJid: "12345@s.whatsapp.net" }, message: { conversation: "hello" } },
        { key: { remoteJid: "12345@s.whatsapp.net" }, message: { conversation: "!" } },
        { key: { remoteJid: "12345@s.whatsapp.net" }, message: { unsupportedMessage: {} } }
    ];

    for (const message of messages) {
        await handleMessage(socket, message);
    }

    assert.equal(socket.sentMessages.length, 0);
});

test("group actions require both the sender and bot to be admins", async () => {
    for (const options of [{ actorAdmin: false }, { botAdmin: false }]) {
        const { socket, groupJid, actorJid, participantActions } = createGroupSocket(options);
        await handleMessage(socket, {
            key: { remoteJid: groupJid, participant: actorJid },
            message: { conversation: "!kick 254700000003" }
        });

        assert.equal(participantActions.length, 0);
        assert.match(socket.sentMessages[0].text, /admin/i);
    }
});

test("an authorized group admin can kick a specified member", async () => {
    const { socket, groupJid, actorJid, targetJid, participantActions } = createGroupSocket();
    await handleMessage(socket, {
        key: { remoteJid: groupJid, participant: actorJid },
        message: { conversation: "!kick 254700000003" }
    });

    assert.deepEqual(participantActions, [[groupJid, [targetJid], "remove"]]);
    assert.match(socket.sentMessages[0].text, /removed successfully/i);
});

test("an authorized group admin can add an international phone number", async () => {
    const { socket, groupJid, actorJid, participantActions } = createGroupSocket();
    await handleMessage(socket, {
        key: { remoteJid: groupJid, participant: actorJid },
        message: { conversation: "!add 254700000004" }
    });

    assert.deepEqual(participantActions, [[groupJid, ["254700000004@s.whatsapp.net"], "add"]]);
    assert.match(socket.sentMessages[0].text, /added successfully/i);
});

test("group name changes require the group admin checks", async () => {
    const { socket, groupJid, actorJid } = createGroupSocket();
    const updatedSubjects = [];
    socket.groupUpdateSubject = async (...args) => updatedSubjects.push(args);

    await handleMessage(socket, {
        key: { remoteJid: groupJid, participant: actorJid },
        message: { conversation: "!setname New group name" }
    });

    assert.deepEqual(updatedSubjects, [[groupJid, "New group name"]]);
    assert.match(socket.sentMessages[0].text, /Group name updated/);
});

test("calculator safely evaluates arithmetic and rejects code input", async () => {
    const socket = createSocket();

    for (const expression of ["(2 + 3) * 4", "process.exit()"]) {
        await handleMessage(socket, {
            key: { remoteJid: "12345@s.whatsapp.net" },
            message: { conversation: `!calculator ${expression}` }
        });
    }

    assert.equal(socket.sentMessages[0].text, "Result: 20");
    assert.match(socket.sentMessages[1].text, /Use numbers/);
});

test("reverse and geturl work with command arguments", async () => {
    const socket = createSocket();

    for (const command of [
        "!reverse hello 🌍",
        "!geturl Visit https://example.com/page."
    ]) {
        await handleMessage(socket, {
            key: { remoteJid: "12345@s.whatsapp.net" },
            message: { conversation: command }
        });
    }

    assert.equal(socket.sentMessages[0].text, "🌍 olleh");
    assert.equal(socket.sentMessages[1].text, "https://example.com/page");
});

test("weather uses configured API settings without exposing its key", async () => {
    const socket = createSocket();
    const oldValues = {
        apiUrl: process.env.WEATHER_API_URL,
        apiKey: process.env.WEATHER_API_KEY,
        units: process.env.WEATHER_UNITS
    };
    const originalFetch = globalThis.fetch;
    let requestUrl;

    process.env.WEATHER_API_URL = "https://weather.example.test/current";
    process.env.WEATHER_API_KEY = "test-weather-key";
    process.env.WEATHER_UNITS = "metric";
    globalThis.fetch = async (url) => {
        requestUrl = new URL(url);
        return {
            ok: true,
            status: 200,
            json: async () => ({
                name: "Nairobi",
                sys: { country: "KE" },
                main: { temp: 24, feels_like: 25, humidity: 50 },
                weather: [{ description: "clear sky" }]
            })
        };
    };

    try {
        await handleMessage(socket, {
            key: { remoteJid: "12345@s.whatsapp.net" },
            message: { conversation: "!weather Nairobi" }
        });
    } finally {
        globalThis.fetch = originalFetch;
        if (oldValues.apiUrl === undefined) delete process.env.WEATHER_API_URL;
        else process.env.WEATHER_API_URL = oldValues.apiUrl;
        if (oldValues.apiKey === undefined) delete process.env.WEATHER_API_KEY;
        else process.env.WEATHER_API_KEY = oldValues.apiKey;
        if (oldValues.units === undefined) delete process.env.WEATHER_UNITS;
        else process.env.WEATHER_UNITS = oldValues.units;
    }

    assert.equal(requestUrl.searchParams.get("appid"), "test-weather-key");
    assert.match(socket.sentMessages[0].text, /24°C/);
    assert.doesNotMatch(socket.sentMessages[0].text, /test-weather-key/);
});

test("translate uses a configured endpoint and validates its response", async () => {
    const socket = createSocket();
    const oldUrl = process.env.TRANSLATE_API_URL;
    const oldKey = process.env.TRANSLATE_API_KEY;
    const originalFetch = globalThis.fetch;
    let requestBody;
    process.env.TRANSLATE_API_URL = "https://translate.example.test/translate";
    process.env.TRANSLATE_API_KEY = "test-translation-key";
    globalThis.fetch = async (url, options) => {
        assert.equal(new URL(url).href, process.env.TRANSLATE_API_URL);
        requestBody = JSON.parse(options.body);
        return {
            ok: true,
            status: 200,
            json: async () => ({ translatedText: "bonjour" })
        };
    };

    try {
        await handleMessage(socket, {
            key: { remoteJid: "12345@s.whatsapp.net" },
            message: { conversation: "!translate fr hello" }
        });
    } finally {
        globalThis.fetch = originalFetch;
        if (oldUrl === undefined) delete process.env.TRANSLATE_API_URL;
        else process.env.TRANSLATE_API_URL = oldUrl;
        if (oldKey === undefined) delete process.env.TRANSLATE_API_KEY;
        else process.env.TRANSLATE_API_KEY = oldKey;
    }

    assert.deepEqual(requestBody, {
        q: "hello",
        source: "auto",
        target: "fr",
        format: "text",
        api_key: "test-translation-key"
    });
    assert.equal(socket.sentMessages[0].text, "bonjour");
});

test("media commands explain how to provide an image or sticker", async () => {
    const socket = createSocket();

    for (const command of ["!sticker", "!toimage"]) {
        await handleMessage(socket, {
            key: { remoteJid: "12345@s.whatsapp.net" },
            message: { conversation: command }
        });
    }

    assert.match(socket.sentMessages[0].text, /Send an image/);
    assert.match(socket.sentMessages[1].text, /Reply to a sticker/);
});

test("image and sticker conversion produce the expected formats and dimensions", async () => {
    const source = await sharp({
        create: {
            width: 20,
            height: 30,
            channels: 4,
            background: { r: 20, g: 80, b: 140, alpha: 1 }
        }
    }).png().toBuffer();

    const sticker = await convertImageToSticker(source);
    const stickerMetadata = await sharp(sticker).metadata();
    const image = await convertStickerToPng(sticker);
    const imageMetadata = await sharp(image).metadata();

    assert.equal(stickerMetadata.format, "webp");
    assert.equal(stickerMetadata.width, 512);
    assert.equal(stickerMetadata.height, 512);
    assert.equal(imageMetadata.format, "png");
});

test("warn and mute require group admin authorization", async () => {
    const { socket, groupJid, actorJid } = createGroupSocket();
    const warnings = [];
    const updates = [];
    const store = {
        getGroup: async () => ({}),
        updateGroup: async (...args) => updates.push(args),
        addWarning: async (...args) => {
            warnings.push(args);
            return 1;
        }
    };
    socket.groupSettingUpdate = async (...args) => updates.push(args);

    await handleMessage(socket, {
        key: { remoteJid: groupJid, participant: actorJid },
        message: { conversation: "!warn 254700000003 repeated spam" }
    }, { store });
    await handleMessage(socket, {
        key: { remoteJid: groupJid, participant: actorJid },
        message: { conversation: "!mute" }
    }, { store });

    assert.deepEqual(warnings, [[groupJid, "254700000003@s.whatsapp.net", "repeated spam"]]);
    assert.deepEqual(updates, [[groupJid, "announcement"]]);
    assert.match(socket.sentMessages[0].text, /warned/);
    assert.match(socket.sentMessages[1].text, /only admins/);
});

test("antilink removes a non-admin's link when enabled and bot has permission", async () => {
    const { socket, groupJid, targetJid } = createGroupSocket();
    const deleted = [];
    socket.sendMessage = async (jid, payload) => {
        socket.sentMessages.push({ jid, ...payload });
        if (payload.delete) deleted.push(payload.delete);
    };
    const message = {
        key: { remoteJid: groupJid, participant: targetJid, id: "message-1" },
        message: { conversation: "Please visit https://example.com" }
    };
    const store = {
        getGroup: async () => ({ antilink: true })
    };

    await handleMessage(socket, message, { store });

    assert.deepEqual(deleted, [message.key]);
    assert.match(socket.sentMessages[1].text, /link was removed/);
});

test("group moderation settings persist and warnings survive store reload", async () => {
    const directory = await mkdtemp(join(tmpdir(), "en-xmd-moderation-"));
    const filePath = join(directory, "moderation.json");

    try {
        const store = createModerationStore(filePath);
        await store.updateGroup("120000000000000000@g.us", {
            antilink: true,
            antibadword: ["spam"],
            antibadwordEnabled: true
        });
        const warningCount = await store.addWarning(
            "120000000000000000@g.us",
            "254700000003@s.whatsapp.net",
            "spam"
        );
        const reloaded = createModerationStore(filePath);

        assert.equal(warningCount, 1);
        assert.equal((await reloaded.getGroup("120000000000000000@g.us")).antilink, true);
        const persisted = JSON.parse(await readFile(filePath, "utf8"));
        assert.equal(
            persisted.groups["120000000000000000@g.us"].warnings["254700000003@s.whatsapp.net"][0].reason,
            "spam"
        );
    } finally {
        await rm(directory, { recursive: true, force: true });
    }
});

test("owner commands reject non-owners and allow the configured owner to change prefix", async () => {
    const socket = createSocket();
    const ownerJid = "254700000001@s.whatsapp.net";
    const oldOwnerNumber = process.env.OWNER_NUMBER;
    const storedSettings = {};
    const store = {
        getGroup: async () => ({}),
        getBotSetting: async (key) => storedSettings[key],
        setBotSetting: async (key, value) => {
            storedSettings[key] = value;
        }
    };
    process.env.OWNER_NUMBER = "254700000001";

    try {
        await handleMessage(socket, {
            key: { remoteJid: "254700000099@s.whatsapp.net" },
            message: { conversation: "!setprefix ?" }
        }, { store });
        await handleMessage(socket, {
            key: { remoteJid: ownerJid },
            message: { conversation: "!setprefix ?" }
        }, { store });
        await handleMessage(socket, {
            key: { remoteJid: ownerJid },
            message: { conversation: "?mode private" }
        }, { store });
        await handleMessage(socket, {
            key: { remoteJid: "254700000099@s.whatsapp.net" },
            message: { conversation: "?ping" }
        }, { store });
    } finally {
        if (oldOwnerNumber === undefined) delete process.env.OWNER_NUMBER;
        else process.env.OWNER_NUMBER = oldOwnerNumber;
    }

    assert.match(socket.sentMessages[0].text, /restricted to the configured bot owner/);
    assert.equal(storedSettings.prefix, "?");
    assert.equal(socket.sentMessages[1].text, "Command prefix changed to ?");
    assert.equal(storedSettings.mode, "private");
    assert.equal(socket.sentMessages[2].text, "Bot command access set to private.");
    assert.equal(socket.sentMessages[3].text, "EN. XMD is in owner-only mode.");
});

test("antibadword filter is disabled until enabled and removes configured words", async () => {
    const { socket, groupJid, targetJid } = createGroupSocket();
    const deleted = [];
    socket.sendMessage = async (jid, payload) => {
        socket.sentMessages.push({ jid, ...payload });
        if (payload.delete) deleted.push(payload.delete);
    };
    const store = {
        getGroup: async () => ({
            antibadword: ["spam"],
            antibadwordEnabled: false
        })
    };
    const message = {
        key: { remoteJid: groupJid, participant: targetJid, id: "message-2" },
        message: { conversation: "spam message" }
    };

    await handleMessage(socket, message, { store });
    assert.equal(deleted.length, 0);

    store.getGroup = async () => ({ antibadword: ["spam"], antibadwordEnabled: true });
    await handleMessage(socket, message, { store });
    assert.deepEqual(deleted, [message.key]);
    assert.match(socket.sentMessages[1].text, /blocked word was removed/);
});
