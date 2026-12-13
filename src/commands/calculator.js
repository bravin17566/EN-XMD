function calculate(expression) {
    if (expression.length > 100) {
        throw new SyntaxError("Expression is too long. Keep it under 100 characters.");
    }

    let position = 0;
    const skipWhitespace = () => {
        while (/\s/.test(expression[position] || "")) position += 1;
    };

    function parseExpression() {
        let value = parseTerm();
        skipWhitespace();

        while (expression[position] === "+" || expression[position] === "-") {
            const operator = expression[position++];
            const right = parseTerm();
            value = operator === "+" ? value + right : value - right;
            skipWhitespace();
        }

        return value;
    }

    function parseTerm() {
        let value = parseUnary();
        skipWhitespace();

        while (["*", "/", "%"].includes(expression[position])) {
            const operator = expression[position++];
            const right = parseUnary();
            if ((operator === "/" || operator === "%") && right === 0) {
                throw new RangeError("Division by zero is not allowed.");
            }
            if (operator === "*") value *= right;
            if (operator === "/") value /= right;
            if (operator === "%") value %= right;
            skipWhitespace();
        }

        return value;
    }

    function parseUnary() {
        skipWhitespace();
        if (expression[position] === "+") {
            position += 1;
            return parseUnary();
        }
        if (expression[position] === "-") {
            position += 1;
            return -parseUnary();
        }
        return parsePower();
    }

    function parsePower() {
        const base = parsePrimary();
        skipWhitespace();

        if (expression[position] === "^") {
            position += 1;
            return base ** parseUnary();
        }

        return base;
    }

    function parsePrimary() {
        skipWhitespace();

        if (expression[position] === "(") {
            position += 1;
            const value = parseExpression();
            skipWhitespace();
            if (expression[position] !== ")") {
                throw new SyntaxError("Missing closing parenthesis.");
            }
            position += 1;
            return value;
        }

        const match = expression.slice(position).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i);
        if (!match) throw new SyntaxError("Use numbers, parentheses, and + - * / % ^ operators.");

        position += match[0].length;
        return Number(match[0]);
    }

    const result = parseExpression();
    skipWhitespace();
    if (position !== expression.length) {
        throw new SyntaxError("Invalid expression. Use numbers, parentheses, and + - * / % ^ operators.");
    }
    if (!Number.isFinite(result)) throw new RangeError("The result is outside the supported numeric range.");

    return result;
}

export default {
    name: "calculator",
    aliases: ["calc"],
    description: "Evaluate a basic arithmetic expression.",
    usage: "!calculator <expression>",
    category: "Utility",
    async execute({ socket, jid, args, message }) {
        const expression = args.join(" ").trim();
        if (!expression) {
            await socket.sendMessage(jid, {
                text: "Usage: !calculator <expression> (supports +, -, *, /, %, ^, and parentheses)."
            });
            return;
        }

        try {
            await socket.sendMessage(jid, {
                text: `Result: ${calculate(expression)}`
            });
        } catch (error) {
            if (!(error instanceof SyntaxError || error instanceof RangeError)) throw error;
            await socket.sendMessage(jid, { text: error.message });
        }
    }
};
