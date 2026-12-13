import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import makeWASocket, {
    DisconnectReason,
    useMultiFileAuthState
} from "@whiskeysockets/baileys";
import pino from "pino";
import { handleMessage } from "./handlers/messageHandler.js";
import { registerShutdownHandler } from "./lib/runtime.js";

const authDirectory = resolve(
    process.env.SESSION_DIR || resolve(dirname(fileURLToPath(import.meta.url)), "../session")
);
const reconnectBaseDelay = 1000;
const reconnectMaxDelay = 30000;

let connectionPromise;
let activeSocket;
let reconnectTimer;
let retryAttempt = 0;
let shuttingDown = false;

function scheduleReconnect(state, saveCreds) {
    if (shuttingDown || reconnectTimer) return;

    const delay = Math.min(reconnectBaseDelay * (2 ** retryAttempt), reconnectMaxDelay);
    retryAttempt += 1;
    console.warn(`WhatsApp connection closed. Reconnecting in ${delay / 1000}s.`);

    reconnectTimer = setTimeout(() => {
        reconnectTimer = undefined;

        try {
            createSocket(state, saveCreds);
        } catch (error) {
            console.error("WhatsApp reconnection failed:", error);
            scheduleReconnect(state, saveCreds);
        }
    }, delay);
    reconnectTimer.unref?.();
}

function createSocket(state, saveCreds) {
    const socket = makeWASocket({
        auth: state,
        logger: pino({ level: "silent" }),
        browser: ["EN. XMD", "Chrome", "1.0.0"]
    });
    activeSocket = socket;
    registerShutdownHandler(async () => {
        shuttingDown = true;
        if (reconnectTimer) {
            clearTimeout(reconnectTimer);
            reconnectTimer = undefined;
        }

        const currentSocket = activeSocket;
        if (currentSocket) {
            await currentSocket.end(undefined);
            if (activeSocket === currentSocket) activeSocket = undefined;
        }
    });

    socket.ev.on("creds.update", async () => {
        try {
            await saveCreds();
        } catch (error) {
            console.error("Failed to persist WhatsApp authentication state:", error);
        }
    });
    socket.ev.on("messages.upsert", async ({ messages, type }) => {
        if (socket !== activeSocket || type !== "notify") return;

        for (const message of messages) {
            try {
                await handleMessage(socket, message);
            } catch (error) {
                console.error("Message handling failed:", error);
            }
        }
    });

    socket.ev.on("connection.update", (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            if (process.env.ENABLE_TERMINAL_QR === "true") {
                import("qrcode-terminal").then(({ default: qrTerminal }) => {
                    qrTerminal.generate(qr, { small: true });
                }).catch((error) => {
                    console.error("Failed to render pairing QR code:", error);
                });
            } else {
                console.warn("A pairing QR code is available but was not printed. Set ENABLE_TERMINAL_QR=true only in a trusted local terminal.");
            }
        }

        if (connection === "open") {
            retryAttempt = 0;
            console.log("EN. XMD connected successfully.");
        }

        if (connection === "close" && socket === activeSocket) {
            const statusCode = lastDisconnect?.error?.output?.statusCode;

            if (statusCode === DisconnectReason.loggedOut) {
                console.error("WhatsApp logged out. Re-authentication is required.");
                return;
            }

            scheduleReconnect(state, saveCreds);
        }
    });

    return socket;
}

export async function connectToWhatsApp() {
    if (shuttingDown) {
        throw new Error("WhatsApp connection has been shut down.");
    }
    if (connectionPromise) return connectionPromise;

    connectionPromise = (async () => {
        const { state, saveCreds } = await useMultiFileAuthState(authDirectory);
        return createSocket(state, saveCreds);
    })();

    return connectionPromise;
}
