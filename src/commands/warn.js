import { requireGroupAdmin, resolveGroupTarget } from "../lib/groupCommands.js";

export default {
    name: "warn",
    aliases: [],
    description: "Record an administrative warning for a group member.",
    usage: "!warn @member [reason] (or reply to their message)",
    category: "Moderation",
    async execute(context) {
        const metadata = await requireGroupAdmin(context, { requireBotAdmin: false });
        if (!metadata) return;

        const target = await resolveGroupTarget(context, metadata);
        if (!target) return;

        const reason = context.args.slice(1).join(" ").trim().slice(0, 200) || "No reason provided";
        const count = await context.moderationStore.addWarning(
            context.jid,
            target.id,
            reason
        );
        await context.socket.sendMessage(context.jid, {
            text: `⚠️ Member warned (${count} recorded warning${count === 1 ? "" : "s"}).\nReason: ${reason}`,
            mentions: [target.id]
        });
    }
};
