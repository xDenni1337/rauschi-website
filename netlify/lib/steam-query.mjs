// Fragt die öffentlichen Regeln eines Spielservers ab (Steam A2S_RULES über UDP).
// ARK nennt dort unter DayTime_s den Tag im Spiel, aber nicht die Uhrzeit.
import dgram from "node:dgram";

const NO_CHALLENGE = Buffer.from([0xff, 0xff, 0xff, 0xff]);
const request = (challenge) => Buffer.concat([Buffer.from([0xff, 0xff, 0xff, 0xff, 0x56]), challenge]);

// 0x45, Anzahl (2 Byte), danach Name und Wert, jeweils mit Nullbyte am Ende
function parseRules(data) {
  const texts = data.toString("utf8", 3).split("\0");
  const rules = {};
  for (let i = 0; i + 1 < texts.length; i += 2) rules[texts[i]] = texts[i + 1];
  return rules;
}

export function queryRules({ host, port, timeout = 800 }) {
  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket("udp4");
    const parts = [];
    const finish = (err, rules) => {
      clearTimeout(limit);
      socket.close();
      err ? reject(err) : resolve(rules);
    };
    const limit = setTimeout(() => finish(new Error("Steam-Abfrage: keine Antwort")), timeout);
    const read = (data) => {
      if (data[0] === 0x41) socket.send(request(data.subarray(1, 5)), port, host); // erst die Kontrollnummer zurückschicken
      else if (data[0] === 0x45) finish(null, parseRules(data));
    };
    socket.on("error", (err) => finish(err));
    socket.on("message", (msg) => {
      if (msg.length < 5) return;
      if (msg.readInt32LE(0) === -1) return read(msg.subarray(4));
      // Lange Antworten kommen in Teilen: -2, id, Anzahl, Nummer, Größe
      if (msg.readInt32LE(0) !== -2 || msg.length < 12) return;
      parts[msg[9]] = msg.subarray(12);
      if (Object.keys(parts).length === msg[8]) read(Buffer.concat(parts).subarray(4));
    });
    socket.send(request(NO_CHALLENGE), port, host);
  });
}
