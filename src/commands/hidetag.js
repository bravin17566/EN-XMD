import { getTaggableParticipants, requireGroupAdmin } from "../lib/groupCommands.js";

export default {
    name: "hidetag",
    aliases: [],
    description: "Mention all group members without showing individual tags.",
    usage: "!hidetag [message]",
    category: "Group",
    async execute(context) {
        const metadata = await requireGroupAdmin(context, { requireBotAdmin: false });
        if (!metadata) return;

        const participants = await getTaggableParticipants(context, metadata);
        if (!participants) return;

        const mentions = participants.map((participant) => participant.id);
        await context.socket.sendMessage(context.jid, {
            text: context.args.join(" ").trim() || "Attention everyone.",
            mentions
        });
    }
};
