const defaultApiUrl = "https://api.openweathermap.org/data/2.5/weather";
const requestTimeoutMs = 10000;

export default {
    name: "weather",
    aliases: [],
    description: "Get current weather for a city using a configured weather API.",
    usage: "!weather <city>",
    category: "Utility",
    async execute({ socket, jid, args }) {
        const city = args.join(" ").trim();
        const apiKey = process.env.WEATHER_API_KEY;
        const apiUrl = process.env.WEATHER_API_URL || defaultApiUrl;

        if (!city || city.length > 100) {
            await socket.sendMessage(jid, {
                text: "Usage: !weather <city> (city name must be 1-100 characters)."
            });
            return;
        }
        if (!apiKey) {
            await socket.sendMessage(jid, {
                text: "Weather is not configured yet. Set WEATHER_API_KEY in the bot environment."
            });
            return;
        }

        let endpoint;
        try {
            endpoint = new URL(apiUrl);
        } catch {
            await socket.sendMessage(jid, {
                text: "Weather API configuration is invalid. Check WEATHER_API_URL."
            });
            return;
        }
        if (endpoint.protocol !== "https:") {
            await socket.sendMessage(jid, {
                text: "WEATHER_API_URL must use HTTPS."
            });
            return;
        }

        endpoint.searchParams.set("q", city);
        endpoint.searchParams.set("appid", apiKey);
        endpoint.searchParams.set("units", process.env.WEATHER_UNITS === "imperial" ? "imperial" : "metric");

        let response;
        try {
            response = await fetch(endpoint, {
                redirect: "error",
                signal: AbortSignal.timeout(requestTimeoutMs)
            });
        } catch (error) {
            console.error("Weather provider request failed:", error.name);
            await socket.sendMessage(jid, {
                text: "The weather service is unavailable right now. Please try again later."
            });
            return;
        }

        if (response.status === 404) {
            await socket.sendMessage(jid, {
                text: `No weather result found for "${city}".`
            });
            return;
        }
        if (response.status === 401) {
            await socket.sendMessage(jid, {
                text: "The weather service rejected its configured API key."
            });
            return;
        }
        if (!response.ok) {
            console.error(`Weather provider returned HTTP ${response.status}.`);
            await socket.sendMessage(jid, {
                text: "The weather service could not complete the request."
            });
            return;
        }

        let result;
        try {
            result = await response.json();
        } catch (error) {
            console.error("Weather provider returned invalid JSON:", error.name);
            await socket.sendMessage(jid, {
                text: "The weather service returned an invalid response."
            });
            return;
        }

        if (typeof result.main?.temp !== "number") {
            await socket.sendMessage(jid, {
                text: "The configured weather API returned an unsupported response."
            });
            return;
        }

        const unit = process.env.WEATHER_UNITS === "imperial" ? "°F" : "°C";
        const description = result.weather?.[0]?.description || "Current conditions unavailable";
        const location = [result.name, result.sys?.country].filter(Boolean).join(", ");
        await socket.sendMessage(jid, {
            text: `〔 WEATHER ${location ? `- ${location}` : ""} 〕
${description}
Temperature: ${result.main.temp}${unit}
Feels like: ${typeof result.main.feels_like === "number" ? `${result.main.feels_like}${unit}` : "Unknown"}
Humidity: ${typeof result.main.humidity === "number" ? `${result.main.humidity}%` : "Unknown"}`
        });
    }
};
