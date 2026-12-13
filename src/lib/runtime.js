let shutdownHandler = async () => {};

export function registerShutdownHandler(handler) {
    shutdownHandler = handler;
}

export async function shutdownBot() {
    await shutdownHandler();
}
