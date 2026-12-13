import { requireGroupAdmin, resolveGroupTarget, updateGroupParticipant } from "../lib/groupCommands.js";

export default {
    name: "demote",
    aliases: [],
    description: "Demote a group admin to member.",
    usage: "!demote @admin (or reply to their message)",
    category: "Group",
    async execute(context) {
        const metadata = await requireGroupAdmin(context);
        if (!metadata) return;

        const target = await resolveGroupTarget(context, metadata);
        if (!target) return;
        if (target.admin !== "admin" && target.admin !== "superadmin" && !target.isAdmin && !target.isSuperAdmin) {
            await context.socket.sendMessage(context.jid, {
                text: "That participant is not a group admin."
            });
            return;
        }
        if (target.admin === "superadmin" || target.isSuperAdmin) {
            await context.socket.sendMessage(context.jid, {
                text: "The group creator cannot be demoted."
            });
            return;
        }

        await updateGroupParticipant(context.socket, context.jid, target, "demote");
    }
};
