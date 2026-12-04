import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, rmdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./ajustar-srt.mjs", import.meta.url));

function withSubtitle(content, check) {
  const directory = mkdtempSync(join(tmpdir(), "ajustar-srt-"));
  const input = join(directory, "legenda original.srt");
  const output = join(directory, "legenda ajustada.srt");

  try {
    writeFileSync(input, content);
    check({ input, output });
  } finally {
    rmSync(input, { force: true });
    rmSync(output, { force: true });
    rmdirSync(directory);
  }
}

function shift(input, offset, output) {
  const result = spawnSync(process.execPath, [script, input, offset, output], { encoding: "utf8" });
  if (result.error) throw result.error;
  return result;
}

test("atrasa uma legenda em CRLF sem perder acentos, marcações ou coordenadas", () => {
  const content = "\uFEFF1\r\n00:59:59,750 --> 01:00:00,000 X1:10\r\nCafé\r\n<i>Ação</i>\r\n";
  withSubtitle(content, ({ input, output }) => {
    const result = shift(input, "500", output);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(
      readFileSync(output, "utf8"),
      "1\r\n01:00:00,250 --> 01:00:00,500 X1:10\r\nCafé\r\n<i>Ação</i>\r\n",
    );
  });
});

test("remove falas anteriores a zero, recorta uma fala parcial e renumera os blocos", () => {
  const content = [
    "1\n00:00:00,100 --> 00:00:01,000\nPrimeira fala",
    "2\n00:00:01,200 --> 00:00:02,000\nSegunda fala",
    "3\n00:00:02,000 --> 00:00:03,000\nTerceira fala",
  ].join("\n\n");
  withSubtitle(content, ({ input, output }) => {
    const result = shift(input, "-1500", output);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(
      readFileSync(output, "utf8"),
      "1\n00:00:00,000 --> 00:00:00,500\nSegunda fala\n\n2\n00:00:00,500 --> 00:00:01,500\nTerceira fala\n",
    );
  });
});

test("grava uma saída vazia quando a última fala termina exatamente em zero", () => {
  withSubtitle("1\n00:00:00,000 --> 00:00:00,500\nFala\n", ({ input, output }) => {
    const result = shift(input, "-500", output);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(output, "utf8"), "");
  });
});

test("identifica o bloco com horário inválido e não grava uma legenda parcial", () => {
  const content = "1\n00:00:00,000 --> 00:00:01,000\nFala\n\n2\n00:00:01,000 --> 00:00:65,000\nErro\n";
  withSubtitle(content, ({ input, output }) => {
    const result = shift(input, "500", output);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Horário inválido no bloco 2/);
    assert.equal(existsSync(output), false);
  });
});

test("explica que a entrada precisa estar em UTF-8", () => {
  withSubtitle(Buffer.from([0xff]), ({ input, output }) => {
    const result = shift(input, "0", output);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /precisa estar em UTF-8/);
    assert.equal(existsSync(output), false);
  });
});

test("preserva o arquivo original quando o mesmo caminho é usado como saída", () => {
  const content = "1\n00:00:00,000 --> 00:00:01,000\nFala\n";
  withSubtitle(content, ({ input }) => {
    const result = shift(input, "500", input);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /arquivo de saída já existe/);
    assert.equal(readFileSync(input, "utf8"), content);
  });
});
