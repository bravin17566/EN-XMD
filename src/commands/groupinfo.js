import { getGroupMetadata } from "../lib/groupCommands.js";

export default {
    name: "groupinfo",
    aliases: [],
    description: "Show information about this group.",
    usage: "!groupinfo",
    category: "Group",
    async execute({ socket, jid }) {
        const metadata = await getGroupMetadata(socket, jid);
        if (!metadata) return;

        const created = metadata.creation
            ? new Date(metadata.creation * 1000).toISOString().slice(0, 10)
            : "Unknown";
        const description = metadata.desc || "No description set.";
        await socket.sendMessage(jid, {
            text: `〔 GROUP INFO 〕
Name: ${metadata.subject}
Members: ${metadata.participants?.length ?? metadata.size ?? "Unknown"}
Created: ${created}
Description: ${description}`
        });
    }
};
