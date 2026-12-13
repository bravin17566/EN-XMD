import { getTaggableParticipants, requireGroupAdmin } from "../lib/groupCommands.js";

export default {
    name: "tagall",
    aliases: [],
    description: "Mention all group members with a visible list.",
    usage: "!tagall [message]",
    category: "Group",
    async execute(context) {
        const metadata = await requireGroupAdmin(context, { requireBotAdmin: false });
        if (!metadata) return;

        const participants = await getTaggableParticipants(context, metadata);
        if (!participants) return;

        const mentions = participants.map((participant) => participant.id);
        const visibleMentions = mentions.map((participantJid) => `@${participantJid.split("@")[0]}`);
        const message = context.args.join(" ").trim();
        await context.socket.sendMessage(context.jid, {
            text: [message || "Attention everyone:", ...visibleMentions].join("\n"),
            mentions
        });
    }
};
