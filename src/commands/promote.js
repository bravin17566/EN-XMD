import { requireGroupAdmin, resolveGroupTarget, updateGroupParticipant } from "../lib/groupCommands.js";

export default {
    name: "promote",
    aliases: [],
    description: "Promote a group member to admin.",
    usage: "!promote @member (or reply to their message)",
    category: "Group",
    async execute(context) {
        const metadata = await requireGroupAdmin(context);
        if (!metadata) return;

        const target = await resolveGroupTarget(context, metadata);
        if (!target) return;
        if (target.admin === "admin" || target.admin === "superadmin" || target.isAdmin || target.isSuperAdmin) {
            await context.socket.sendMessage(context.jid, {
                text: "That participant is already a group admin."
            });
            return;
        }

        await updateGroupParticipant(context.socket, context.jid, target, "promote");
    }
};
