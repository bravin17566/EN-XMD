export default {
    name: "info",
    aliases: ["about"],
    description: "Show information about EN. XMD.",
    usage: "!info",
    category: "General",
    async execute({ socket, jid, prefix }) {
        await socket.sendMessage(jid, {
            text: `〔 EN. XMD 〕
Enock Xtreme Multi-Device
WhatsApp automation bot
Prefix: ${prefix}
Language: English`
        });
    }
};
