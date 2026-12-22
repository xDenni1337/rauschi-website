// Kleiner Client für die Fernsteuerung des ARK-Servers (Source RCON über TCP).
// Paket: Länge, id, Typ (je 4 Byte, little endian), Text, zwei Nullbytes.
import net from "node:net";

const LOGIN = 3;
const LOGIN_REPLY = 2; // hat beim Senden dieselbe Nummer wie ein Befehl
const COMMAND = 2;
const QUIET_MS = 250; // so lange nach dem letzten Paket gilt eine Antwort als vollständig

export class RconError extends Error {
  // code: "timeout", "refused", "auth" oder "closed"
  constructor(code) {
    super(`RCON: ${code}`);
    this.code = code;
  }
}

// ARK schickt je nach Sprache UTF-8 oder Latin-1
function decode(bytes) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return bytes.toString("latin1");
  }
}

function packet(id, type, text) {
  const body = Buffer.from(text, "utf8");
  const buffer = Buffer.alloc(body.length + 14);
  buffer.writeInt32LE(body.length + 10, 0);
  buffer.writeInt32LE(id, 4);
  buffer.writeInt32LE(type, 8);
  body.copy(buffer, 12);
  return buffer;
}

// Meldet sich an, schickt die Befehle nacheinander und liefert die Antworten in derselben Reihenfolge
export function rcon({ host, port, password, timeout = 5000 }, commands) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host, port });
    const replies = [];
    let buffer = Buffer.alloc(0);
    let step = 0; // 0 = Anmeldung, danach Nummer des laufenden Befehls
    let parts = [];
    let quiet = null;

    const finish = (err) => {
      clearTimeout(quiet);
      clearTimeout(limit);
      socket.destroy();
      err ? reject(err) : resolve(replies);
    };
    const limit = setTimeout(() => finish(new RconError("timeout")), timeout);

    const next = () => {
      if (step > 0) replies.push(decode(Buffer.concat(parts)).trim());
      parts = [];
      if (step === commands.length) return finish();
      step++;
      socket.write(packet(step, COMMAND, commands[step - 1]));
    };

    socket.on("connect", () => socket.write(packet(1000, LOGIN, password)));
    socket.on("error", (e) => finish(new RconError(e.code === "ECONNREFUSED" ? "refused" : e.code === "ETIMEDOUT" ? "timeout" : "closed")));
    socket.on("close", () => finish(new RconError("closed")));
    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 4) {
        const size = buffer.readInt32LE(0);
        if (size < 10 || size > 1 << 20) return finish(new RconError("closed")); // spricht kein RCON
        if (buffer.length < size + 4) return;
        const id = buffer.readInt32LE(4);
        const type = buffer.readInt32LE(8);
        const body = buffer.subarray(12, size + 2);
        buffer = buffer.subarray(size + 4);

        if (step === 0) {
          if (type !== LOGIN_REPLY) continue; // manche Server schicken vorher ein leeres Paket
          if (id === -1) return finish(new RconError("auth"));
          next();
        } else if (id === step) { // alles andere sind Lebenszeichen des Servers
          parts.push(body);
          clearTimeout(quiet);
          quiet = setTimeout(next, QUIET_MS);
        }
      }
    });
  });
}
