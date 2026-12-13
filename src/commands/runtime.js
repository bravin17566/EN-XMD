const startTime = Date.now();

export default {
    name: "runtime",
    aliases: [],
    description: "Show how long the bot has been running.",
    usage: "!runtime",
    category: "General",
    async execute({ socket, jid }) {
        const uptime = Date.now() - startTime;
        const seconds = Math.floor(uptime / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);

        await socket.sendMessage(jid, {
            text: `⏱️ EN. XMD Runtime:\n${hours} hours, ${minutes % 60} minutes, ${seconds % 60} seconds`
        });
    }
};
