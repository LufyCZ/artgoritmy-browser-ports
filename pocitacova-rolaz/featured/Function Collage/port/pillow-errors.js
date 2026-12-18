// Pillow can open a container before the app fails to decode its thumbnail.
export class PillowRasterError extends Error {
    constructor(message, name = 'OSError') {
        super(message);
        this.name = name;
    }
}

export function byteLiteral(key) {
    const quote = key.includes("'") && !key.includes('"') ? '"' : "'";
    let result = '';
    for (const c of key) {
        const n = c.charCodeAt(0);
        result += c === '\t' ? '\\t' : c === '\r' ? '\\r' : c === '\n' ? '\\n' :
            c === quote || c === '\\' ? '\\' + c :
            n < 32 || n > 126 ? '\\x' + n.toString(16).padStart(2, '0') : c;
    }
    return 'b' + quote + result + quote;
}
