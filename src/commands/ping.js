export default {
    name: "ping",
    aliases: [],
    description: "Check whether EN. XMD is active.",
    usage: "!ping",
    category: "General",
    async execute({ socket, jid }) {
        await socket.sendMessage(jid, {
            text: "🏓 Pong!\nEN. XMD is active."
        });
    }
};
