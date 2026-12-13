import { readdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const commandsDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "../commands");

export async function loadCommands(directory = commandsDirectory) {
    const entries = await readdir(directory, { withFileTypes: true });
    const commandFiles = entries
        .filter((entry) => entry.isFile() && entry.name.endsWith(".js"))
        .sort((left, right) => left.name.localeCompare(right.name));
    const commands = new Map();

    for (const file of commandFiles) {
        const moduleUrl = pathToFileURL(resolve(directory, file.name)).href;
        const { default: command } = await import(moduleUrl);

        if (
            !command ||
            typeof command.name !== "string" ||
            !Array.isArray(command.aliases) ||
            typeof command.description !== "string" ||
            typeof command.usage !== "string" ||
            typeof command.category !== "string" ||
            typeof command.execute !== "function"
        ) {
            throw new TypeError(`Invalid command definition in ${file.name}`);
        }

        const names = [command.name, ...command.aliases];
        for (const name of names) {
            if (typeof name !== "string" || !name.trim()) {
                throw new TypeError(`Invalid command name in ${file.name}`);
            }

            const normalizedName = name.toLowerCase();
            if (commands.has(normalizedName)) {
                throw new Error(`Duplicate command name or alias "${normalizedName}" in ${file.name}`);
            }

            commands.set(normalizedName, command);
        }
    }

    return commands;
}
