import { executeAdminModerationCommand } from "../lib/moderation.js";

export default {
    name: "unmute",
    aliases: [],
    description: "Allow all group members to send messages again.",
    usage: "!unmute",
    category: "Moderation",
    async execute(context) {
        if (!await executeAdminModerationCommand(context)) return;

        await context.socket.groupSettingUpdate(context.jid, "not_announcement");
        await context.socket.sendMessage(context.jid, {
            text: "Group unmuted: all members can send messages."
        });
    }
};
