import { normalizeMessageContent } from "@whiskeysockets/baileys";
import { loadCommands } from "../lib/commandLoader.js";
import { DEFAULT_PREFIX } from "../lib/config.js";
import { enforceGroupFilters } from "../lib/moderation.js";
import { moderationStore } from "../database/moderationStore.js";
import { isConfiguredOwner } from "../lib/owner.js";

const commands = await loadCommands();

export async function handleMessage(socket, message, { store = moderationStore } = {}) {
    const jid = message?.key?.remoteJid;
    if (!jid || message.key?.fromMe || jid === "status@broadcast") return;

    if (await enforceGroupFilters(socket, message, store)) return;

    const prefix = await store.getBotSetting?.("prefix") || DEFAULT_PREFIX;
    const content = normalizeMessageContent(message.message) || {};
    const text =
        content.conversation ||
        content.extendedTextMessage?.text ||
        content.imageMessage?.caption ||
        content.videoMessage?.caption ||
        "";
    const trimmedText = text.trim();

    if (!trimmedText.startsWith(prefix)) return;

    const [requestedCommand, ...args] = trimmedText.slice(prefix.length).trim().split(/\s+/);
    if (!requestedCommand) return;

    const commandName = requestedCommand.toLowerCase();
    const command = commands.get(commandName);
    console.info(`Command received: ${commandName}`);

    const mode = await store.getBotSetting?.("mode");
    if (mode === "private" && !isConfiguredOwner(message)) {
        await socket.sendMessage(jid, {
            text: "EN. XMD is in owner-only mode."
        });
        return;
    }

    if (!command) {
        await socket.sendMessage(jid, {
            text: `Unknown command: ${commandName}\nType ${prefix}help to see available commands.`
        });
        return;
    }

    try {
        await command.execute({
            socket,
            message,
            jid,
            args,
            commands,
            moderationStore: store,
            prefix
        });
    } catch (error) {
        console.error(`Command "${command.name}" failed:`, error);
        await socket.sendMessage(jid, {
            text: "That command encountered an error. Please try again later."
        });
    }
}
