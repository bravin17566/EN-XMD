import { areJidsSameUser } from "@whiskeysockets/baileys";

export function isConfiguredOwner(message) {
    const ownerNumber = process.env.OWNER_NUMBER?.replace(/\D/g, "");
    if (!ownerNumber || !/^\d{7,15}$/.test(ownerNumber)) return false;

    const ownerJid = `${ownerNumber}@s.whatsapp.net`;
    const candidates = [
        message?.key?.participant,
        message?.key?.participantAlt,
        message?.key?.remoteJid?.endsWith("@g.us") ? undefined : message?.key?.remoteJid
    ].filter(Boolean);

    return candidates.some((jid) => areJidsSameUser(ownerJid, jid));
}

export async function requireOwner({ socket, message, jid }) {
    const ownerNumber = process.env.OWNER_NUMBER?.replace(/\D/g, "");
    if (!ownerNumber || !/^\d{7,15}$/.test(ownerNumber)) {
        await socket.sendMessage(jid, {
            text: "Owner commands are disabled until OWNER_NUMBER is configured."
        });
        return false;
    }

    if (!isConfiguredOwner(message)) {
        await socket.sendMessage(jid, {
            text: "This command is restricted to the configured bot owner."
        });
        return false;
    }

    return true;
}
