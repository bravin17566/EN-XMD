import { requireGroupAdmin, resolveGroupTarget, updateGroupParticipant } from "../lib/groupCommands.js";

export default {
    name: "kick",
    aliases: ["remove"],
    description: "Remove a member from the group.",
    usage: "!kick @member (or reply to their message)",
    category: "Group",
    async execute(context) {
        const metadata = await requireGroupAdmin(context);
        if (!metadata) return;

        const target = await resolveGroupTarget(context, metadata);
        if (!target) return;

        await updateGroupParticipant(context.socket, context.jid, target, "remove");
    }
};
