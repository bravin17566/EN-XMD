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
let pairingCodeRequestAttempted = false;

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

    let pairingPhoneNumber;
    const pairingCodeRequested = process.env.PAIRING_CODE_REQUEST?.trim().toLowerCase() === "true";
    if (!state.creds.registered && pairingCodeRequested) {
        const configuredPhoneNumber = process.env.PAIRING_PHONE_NUMBER?.trim();
        const normalizedPhoneNumber = configuredPhoneNumber?.replace(/\D/g, "");
        const ownerNumber = process.env.OWNER_NUMBER?.replace(/\D/g, "");

        if (
            !configuredPhoneNumber
            || !/^\+?[\d\s().-]+$/.test(configuredPhoneNumber)
            || !/^\d{8,15}$/.test(normalizedPhoneNumber)
        ) {
            console.error("PAIRING_CODE_REQUEST requires a valid PAIRING_PHONE_NUMBER with country code (8-15 digits).");
        } else if (!/^\d{8,15}$/.test(ownerNumber) || ownerNumber !== normalizedPhoneNumber) {
            console.error("Set OWNER_NUMBER to the same international number as PAIRING_PHONE_NUMBER before requesting a pairing code.");
        } else {
            pairingPhoneNumber = normalizedPhoneNumber;
        }
    }

    const requestPairingCodeOnce = () => {
        if (
            !pairingPhoneNumber
            || pairingCodeRequestAttempted
            || state.creds.registered
            || socket !== activeSocket
            || shuttingDown
        ) return;

        pairingCodeRequestAttempted = true;
        void (async () => {
            try {
                if (socket !== activeSocket || shuttingDown || state.creds.registered) return;

                const pairingCode = await socket.requestPairingCode(pairingPhoneNumber);
                console.info(`WhatsApp pairing code (sensitive): ${pairingCode}`);
            } catch (error) {
                if (socket !== activeSocket || shuttingDown) return;

                const errorCode = typeof error === "object" && error !== null
                    && "code" in error && typeof error.code === "string"
                    && /^[A-Z0-9_]+$/.test(error.code)
                    ? ` (${error.code})`
                    : "";
                console.error(
                    `Failed to request WhatsApp pairing code${errorCode}. Verify the pairing settings and network connection. Restart the service to retry.`
                );
            }
        })();
    };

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
            requestPairingCodeOnce();

            if (!pairingPhoneNumber) {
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
