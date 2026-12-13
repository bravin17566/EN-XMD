import { normalizeMessageContent } from "@whiskeysockets/baileys";
import { matchesParticipant, requireGroupAdmin } from "./groupCommands.js";

export function extractMessageText(message) {
    const content = normalizeMessageContent(message?.message) || {};
    return (
        content.conversation ||
        content.extendedTextMessage?.text ||
        content.imageMessage?.caption ||
        content.videoMessage?.caption ||
        ""
    ).trim();
}

export async function executeAdminModerationCommand(context) {
    const metadata = await requireGroupAdmin(context, { requireBotAdmin: false });
    if (!metadata) return null;

    const { socket, message, jid } = context;
    const botJids = [socket.user?.id, socket.user?.lid, socket.user?.phoneNumber].filter(Boolean);
    const bot = metadata.participants.find((participant) =>
        botJids.some((botJid) => matchesParticipant(participant, botJid))
    );
    if (!bot || !(
        bot.isAdmin ||
        bot.isSuperAdmin ||
        bot.admin === "admin" ||
        bot.admin === "superadmin"
    )) {
        await socket.sendMessage(jid, {
            text: "EN. XMD needs to be a group admin to manage moderation settings."
        });
        return null;
    }

    return metadata;
}

export async function enforceGroupFilters(socket, message, store) {
    const jid = message?.key?.remoteJid;
    if (!jid?.endsWith("@g.us") || !message.message) return false;

    const text = extractMessageText(message);
    if (!text) return false;

    const settings = await store.getGroup(jid);
    const linksEnabled = settings.antilink === true;
    const words = settings.antibadwordEnabled === true && Array.isArray(settings.antibadword)
        ? settings.antibadword
        : [];
    if (!linksEnabled && words.length === 0) return false;

    const metadata = await socket.groupMetadata(jid);
    const senderJids = [message.key.participant, message.key.participantAlt].filter(Boolean);
    const sender = metadata.participants.find((participant) =>
        senderJids.some((senderJid) => matchesParticipant(participant, senderJid))
    );
    const senderIsAdmin = sender && (
        sender.isAdmin ||
        sender.isSuperAdmin ||
        sender.admin === "admin" ||
        sender.admin === "superadmin"
    );
    if (senderIsAdmin) return false;

    const containsBannedWord = words.some((word) => text.toLocaleLowerCase().includes(word));
    const containsLink = /(?:https?:\/\/|www\.)[^\s]+/i.test(text);
    const violation = (linksEnabled && containsLink) || containsBannedWord;
    if (!violation) return false;

    const botJids = [socket.user?.id, socket.user?.lid, socket.user?.phoneNumber].filter(Boolean);
    const bot = metadata.participants.find((participant) =>
        botJids.some((botJid) => matchesParticipant(participant, botJid))
    );
    const botIsAdmin = bot && (
        bot.isAdmin ||
        bot.isSuperAdmin ||
        bot.admin === "admin" ||
        bot.admin === "superadmin"
    );

    if (!botIsAdmin) {
        console.warn(`A group filter matched in ${jid}, but EN. XMD is not an admin and cannot remove the message.`);
        return false;
    }

    await socket.sendMessage(jid, { delete: message.key });
    await socket.sendMessage(jid, {
        text: containsLink && linksEnabled
            ? "A message containing a link was removed by the group filter."
            : "A message containing a configured blocked word was removed by the group filter."
    });
    return true;
}
