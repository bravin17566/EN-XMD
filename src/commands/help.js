export default {
    name: "help",
    aliases: ["h"],
    description: "Show help or details for a command.",
    usage: "!help [command]",
    category: "General",
    async execute({ socket, jid, args, commands, prefix }) {
        const requestedName = args[0]?.toLowerCase();

        if (requestedName) {
            const command = commands.get(requestedName);
            if (!command) {
                await socket.sendMessage(jid, {
                    text: `I don't know the command "${requestedName}". Use ${prefix}menu to browse commands.`
                });
                return;
            }

            const aliases = command.aliases.length
                ? `\nAliases: ${command.aliases.map((alias) => `${prefix}${alias}`).join(", ")}`
                : "";
            await socket.sendMessage(jid, {
                text: `〔 ${command.name.toUpperCase()} 〕\n${command.description}\nUsage: ${command.usage.replace(/^!/, prefix)}${aliases}`
            });
            return;
        }

        await socket.sendMessage(jid, {
            text: `EN. XMD Help\nUse ${prefix}menu to browse commands by category.\nExample: ${prefix}help ping`
        });
    }
};
