import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const defaultStorePath = resolve(
    dirname(fileURLToPath(import.meta.url)),
    "../../data/moderation.json"
);
const configuredStorePath = process.env.MODERATION_DATA_PATH
    ? resolve(process.env.MODERATION_DATA_PATH)
    : defaultStorePath;

function createEmptyState() {
    return { groups: {}, settings: {} };
}

function validateState(value) {
    if (!value || typeof value !== "object" || !value.groups || typeof value.groups !== "object") {
        throw new TypeError("Moderation data file has an invalid structure.");
    }

    if (!value.settings || typeof value.settings !== "object") value.settings = {};
    return value;
}

export function createModerationStore(filePath = configuredStorePath) {
    let statePromise;
    let writeQueue = Promise.resolve();

    async function readState() {
        if (!statePromise) {
            statePromise = readFile(filePath, "utf8")
                .then((contents) => validateState(JSON.parse(contents)))
                .catch((error) => {
                    if (error.code === "ENOENT") return createEmptyState();
                    throw error;
                });
        }

        return statePromise;
    }

    async function saveState(state) {
        const serialized = `${JSON.stringify(state, null, 2)}\n`;
        writeQueue = writeQueue.then(async () => {
            await mkdir(dirname(filePath), { recursive: true });
            const temporaryPath = `${filePath}.tmp`;
            await writeFile(temporaryPath, serialized, { encoding: "utf8", mode: 0o600 });
            await rename(temporaryPath, filePath);
        });

        await writeQueue;
    }

    async function getGroup(groupJid) {
        const state = await readState();
        return state.groups[groupJid] || {};
    }

    async function updateGroup(groupJid, update) {
        const state = await readState();
        state.groups[groupJid] = {
            ...state.groups[groupJid],
            ...update
        };
        await saveState(state);
    }

    async function addWarning(groupJid, participantJid, reason) {
        const state = await readState();
        const group = state.groups[groupJid] || {};
        const warnings = { ...(group.warnings || {}) };
        const records = [...(warnings[participantJid] || []), {
            reason,
            createdAt: new Date().toISOString()
        }];
        warnings[participantJid] = records;
        state.groups[groupJid] = { ...group, warnings };
        await saveState(state);
        return records.length;
    }

    async function getBotSetting(key) {
        const state = await readState();
        return state.settings[key];
    }

    async function setBotSetting(key, value) {
        const state = await readState();
        state.settings[key] = value;
        await saveState(state);
    }

    return { getGroup, updateGroup, addWarning, getBotSetting, setBotSetting };
}

export const moderationStore = createModerationStore();
