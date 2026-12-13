import { areJidsSameUser, normalizeMessageContent } from "@whiskeysockets/baileys";

export const MAX_GROUP_MENTIONS = 100;

function isGroupAdmin(participant) {
    return participant?.isAdmin === true ||
        participant?.isSuperAdmin === true ||
        participant?.admin === "admin" ||
        participant?.admin === "superadmin";
}

export function matchesParticipant(participant, jid) {
    if (!jid) return false;

    return [participant.id, participant.lid, participant.phoneNumber]
        .filter(Boolean)
        .some((participantJid) => participantJid === jid || areJidsSameUser(participantJid, jid));
}

export async function getGroupMetadata(socket, jid) {
    if (!jid?.endsWith("@g.us")) {
        await socket.sendMessage(jid, {
            text: "This command can only be used in a group."
        });
        return null;
    }

    return socket.groupMetadata(jid);
}

export async function requireGroupAdmin({ socket, message, jid }, { requireBotAdmin = true } = {}) {
    const metadata = await getGroupMetadata(socket, jid);
    if (!metadata) return null;

    const participants = metadata.participants || [];
    const senderJids = [message.key.participant, message.key.participantAlt].filter(Boolean);
    const sender = participants.find((participant) =>
        senderJids.some((senderJid) => matchesParticipant(participant, senderJid))
    );

    if (!isGroupAdmin(sender)) {
        await socket.sendMessage(jid, {
            text: "Only group admins can use this command."
        });
        return null;
    }

    if (requireBotAdmin) {
        const botJids = [socket.user?.id, socket.user?.lid, socket.user?.phoneNumber].filter(Boolean);
        const bot = participants.find((participant) =>
            botJids.some((botJid) => matchesParticipant(participant, botJid))
        );

        if (!isGroupAdmin(bot)) {
            await socket.sendMessage(jid, {
                text: "EN. XMD needs to be a group admin to do that."
            });
            return null;
        }
    }

    return metadata;
}

export async function resolveGroupTarget({ socket, jid, message, args }, metadata) {
    const content = normalizeMessageContent(message.message) || {};
    const contextInfos = [
        content.extendedTextMessage?.contextInfo,
        content.imageMessage?.contextInfo,
        content.videoMessage?.contextInfo
    ].filter(Boolean);
    const mentionedJids = contextInfos.flatMap((contextInfo) => contextInfo.mentionedJid || []);
    const quotedJids = contextInfos.flatMap((contextInfo) => (
        contextInfo.stanzaId
            ? [contextInfo.participant, contextInfo.participantAlt].filter(Boolean)
            : []
    ));
    const rawNumber = args[0]?.replace(/^@/, "").replace(/[\s()+-]/g, "");
    const numberJid = rawNumber && /^\d{7,15}$/.test(rawNumber)
        ? `${rawNumber}@s.whatsapp.net`
        : undefined;
    const targetJids = [...mentionedJids, ...quotedJids, numberJid].filter(Boolean);
    const target = metadata.participants.find((participant) =>
        targetJids.some((targetJid) => matchesParticipant(participant, targetJid))
    );

    if (!target) {
        await socket.sendMessage(jid, {
            text: "Reply to a group member, mention them, or provide their international phone number."
        });
        return null;
    }

    return target;
}

export async function getTaggableParticipants({ socket, jid }, metadata) {
    const participants = metadata.participants || [];
    if (participants.length > MAX_GROUP_MENTIONS) {
        await socket.sendMessage(jid, {
            text: `Mass mentions are limited to ${MAX_GROUP_MENTIONS} members per message.`
        });
        return null;
    }

    return participants;
}

export async function updateGroupParticipant(socket, jid, participant, action) {
    const [result] = await socket.groupParticipantsUpdate(jid, [participant.id], action);

    if (result?.status !== "200") {
        await socket.sendMessage(jid, {
            text: `WhatsApp could not complete that ${action} action (status ${result?.status ?? "unknown"}).`
        });
        return false;
    }

    const actionLabels = {
        remove: "removed",
        promote: "promoted",
        demote: "demoted"
    };
    const label = actionLabels[action];
    await socket.sendMessage(jid, {
        text: `Participant ${label} successfully.`
    });
    return true;
}
