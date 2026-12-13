import { executeAdminModerationCommand } from "../lib/moderation.js";

export default {
    name: "mute",
    aliases: [],
    description: "Restrict the group so only admins can send messages.",
    usage: "!mute",
    category: "Moderation",
    async execute(context) {
        if (!await executeAdminModerationCommand(context)) return;

        await context.socket.groupSettingUpdate(context.jid, "announcement");
        await context.socket.sendMessage(context.jid, {
            text: "Group muted: only admins can send messages."
        });
    }
};
