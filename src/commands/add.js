import { matchesParticipant, requireGroupAdmin } from "../lib/groupCommands.js";

export default {
    name: "add",
    aliases: [],
    description: "Invite a phone number to the group.",
    usage: "!add <international-phone-number>",
    category: "Group",
    async execute(context) {
        const metadata = await requireGroupAdmin(context);
        if (!metadata) return;

        const number = context.args[0]?.replace(/[\s()+-]/g, "");
        if (!number || !/^\d{7,15}$/.test(number)) {
            await context.socket.sendMessage(context.jid, {
                text: "Usage: !add <international-phone-number> (digits only, including country code)."
            });
            return;
        }

        const targetJid = `${number}@s.whatsapp.net`;
        const alreadyMember = metadata.participants.some((participant) =>
            matchesParticipant(participant, targetJid)
        );
        if (alreadyMember) {
            await context.socket.sendMessage(context.jid, {
                text: "That number is already a group member."
            });
            return;
        }

        const [result] = await context.socket.groupParticipantsUpdate(context.jid, [targetJid], "add");
        if (result?.status !== "200") {
            await context.socket.sendMessage(context.jid, {
                text: `WhatsApp could not add that number (status ${result?.status ?? "unknown"}). They may need to join using an invite link.`
            });
            return;
        }

        await context.socket.sendMessage(context.jid, {
            text: "Participant added successfully."
        });
    }
};
