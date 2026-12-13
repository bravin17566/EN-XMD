import { requireGroupAdmin, resolveGroupTarget, updateGroupParticipant } from "../lib/groupCommands.js";

export default {
    name: "ban",
    aliases: [],
    description: "Remove a member from this group (does not block them on WhatsApp).",
    usage: "!ban @member (or reply to their message)",
    category: "Moderation",
    async execute(context) {
        const metadata = await requireGroupAdmin(context);
        if (!metadata) return;

        const target = await resolveGroupTarget(context, metadata);
        if (!target) return;
        const removed = await updateGroupParticipant(context.socket, context.jid, target, "remove");
        if (removed) {
            await context.socket.sendMessage(context.jid, {
                text: "The member was removed from this group; they were not blocked on WhatsApp."
            });
        }
    }
};
