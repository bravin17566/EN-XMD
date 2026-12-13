export default {
    name: "owner",
    aliases: [],
    description: "Show the bot developer.",
    usage: "!owner",
    category: "General",
    async execute({ socket, jid }) {
        await socket.sendMessage(jid, {
            text: "👑 EN. XMD Developer: Enock"
        });
    }
};
