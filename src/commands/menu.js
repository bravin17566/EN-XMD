export default {
    name: "menu",
    aliases: [],
    description: "Show the command list by category.",
    usage: "!menu",
    category: "General",
    async execute({ socket, jid, commands, prefix }) {
        const uniqueCommands = [...new Set(commands.values())]
            .sort((left, right) => left.category.localeCompare(right.category) || left.name.localeCompare(right.name));
        const categories = [...new Set(uniqueCommands.map((command) => command.category))];
        const lines = [
            "╭━━━〔 EN. XMD 〕━━━╮",
            "┃ Enock Xtreme Multi-Device",
            "┃"
        ];

        for (const category of categories) {
            lines.push(`┣━━━〔 ${category.toUpperCase()} 〕━━━`);
            for (const command of uniqueCommands.filter((item) => item.category === category)) {
                lines.push(`┃ ${prefix}${command.name} - ${command.description}`);
            }
            lines.push("┃");
        }

        lines.push(`╰━━━━━━━━━━━━━━━━╯`, `Use ${prefix}help <command> for command details.`);
        await socket.sendMessage(jid, { text: lines.join("\n") });
    }
};
