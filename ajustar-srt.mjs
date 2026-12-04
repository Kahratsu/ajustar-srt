import { readFile, writeFile } from "node:fs/promises";

function readTimestamp(timestamp, index) {
  const parts = /^(\d{2,}):([0-5]\d):([0-5]\d),(\d{3})$/.exec(timestamp);
  if (!parts) throw new Error(`Horário inválido no bloco ${index}: ${timestamp}`);

  const [hours, minutes, seconds, milliseconds] = parts.slice(1).map(Number);
  const total = ((hours * 60 + minutes) * 60 + seconds) * 1000 + milliseconds;
  if (!Number.isSafeInteger(total)) {
    throw new Error(`Horário fora do intervalo no bloco ${index}: ${timestamp}`);
  }
  return total;
}

function formatTimestamp(total) {
  const hours = Math.floor(total / 3_600_000);
  const minutes = Math.floor(total / 60_000) % 60;
  const seconds = Math.floor(total / 1_000) % 60;
  const milliseconds = String(total % 1_000).padStart(3, "0");
  const clock = [hours, minutes, seconds].map((value) => String(value).padStart(2, "0"));
  return `${clock.join(":")},${milliseconds}`;
}

function shiftSubtitles(source, offset) {
  const lineEnding = source.includes("\r\n") ? "\r\n" : "\n";
  const content = source.replace(/\r\n?/g, "\n").replace(/^(?:[ \t]*\n)+|(?:\n[ \t]*)+$/g, "");
  if (!content.trim()) return "";

  const subtitles = [];
  for (const block of content.split(/\n(?:[ \t]*\n)+/)) {
    const [index, timing = "", ...caption] = block.split("\n");
    const times = /^[ \t]*(\S+)[ \t]*-->[ \t]*(\S+)([ \t].*)?$/.exec(timing);
    if (!/^\d+$/.test(index.trim()) || !times || !caption.length) {
      throw new Error(`Bloco SRT inválido: ${index}`);
    }

    const [, startTime, endTime, settings = ""] = times;
    const start = readTimestamp(startTime, index) + offset;
    const end = readTimestamp(endTime, index) + offset;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end < start) {
      throw new Error(`Intervalo inválido no bloco ${index}`);
    }
    if (end <= 0) continue;

    const startText = formatTimestamp(Math.max(0, start));
    const endText = formatTimestamp(end);
    subtitles.push([subtitles.length + 1, `${startText} --> ${endText}${settings}`, ...caption].join(lineEnding));
  }

  return subtitles.length ? `${subtitles.join(lineEnding.repeat(2))}${lineEnding}` : "";
}

const usage = "Uso: node ajustar-srt.mjs <entrada.srt> <milissegundos> <saida.srt>";
const args = process.argv.slice(2);

try {
  if (args.length === 1 && ["-h", "--help"].includes(args[0])) {
    console.log(usage);
  } else {
    const [input, rawOffset, output] = args;
    const offset = Number(rawOffset);
    if (args.length !== 3 || !/^[+-]?\d+$/.test(rawOffset) || !Number.isSafeInteger(offset)) {
      throw new Error(usage);
    }

    const source = new TextDecoder("utf-8", { fatal: true }).decode(await readFile(input));
    await writeFile(output, shiftSubtitles(source, offset), { flag: "wx" });
    console.log(`Legenda salva em ${output}`);
  }
} catch (error) {
  const messages = {
    EEXIST: "O arquivo de saída já existe. Escolha outro nome.",
    ERR_ENCODING_INVALID_ENCODED_DATA: "A legenda de entrada precisa estar em UTF-8. Salve o SRT nessa codificação e tente novamente.",
  };
  console.error(messages[error.code] ?? error.message);
  process.exitCode = 1;
}
