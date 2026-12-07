// Community Hangman: each issue titled "hangman: guess X" plays one letter.
import { readFile, writeFile } from "node:fs/promises";

const REPO = "Shyam-Makwana/Shyam-Makwana";
const MAX_MISSES = 6;
const WORDS = [
  "javascript", "typescript", "cloudflare", "kubernetes", "postgres", "graphql", "websocket",
  "compiler", "recursion", "algorithm", "database", "function", "variable", "promise",
  "callback", "container", "terminal", "keyboard", "debugger", "frontend", "backend",
  "pipeline", "middleware", "component", "elastic", "phishing", "firewall", "encryption",
  "pokemon", "react", "python", "docker", "lambda", "binary", "browser", "cache", "router",
];

const STATE = "hangman/state.json";
const title = process.env.ISSUE_TITLE || "";
const user = process.env.ISSUE_USER || "someone";

const load = async () => {
  const { w, ...rest } = JSON.parse(await readFile(STATE, "utf8"));
  return { ...rest, word: Buffer.from(w, "base64").toString() };
};
// The word is stored base64 so it isn't spoiled at a glance.
const save = ({ word, ...rest }) => writeFile(STATE, JSON.stringify({ w: Buffer.from(word).toString("base64"), ...rest }, null, 2) + "\n");
const newGame = (prev) => {
  let word;
  do word = WORDS[Math.floor(Math.random() * WORDS.length)];
  while (prev && word === prev.word);
  return { word, guessed: [], misses: 0, players: [], games: prev ? prev.games : 0, wins: prev ? prev.wins : 0, last: prev?.last || null };
};

const misses = (g) => g.guessed.filter((l) => !g.word.includes(l)).length;
const solved = (g) => [...g.word].every((l) => g.guessed.includes(l));

function gallows(n) {
  const h = n > 0 ? "O" : " ", b = n > 1 ? "|" : " ";
  const la = n > 2 ? "/" : " ", ra = n > 3 ? "\\" : " ";
  const ll = n > 4 ? "/" : " ", rl = n > 5 ? "\\" : " ";
  return [
    "  +-----+",
    "  |     |",
    `  ${h}     |`,
    ` ${la}${b}${ra}    |`,
    ` ${ll} ${rl}    |`,
    "        |",
    "  =========",
  ].join("\n");
}

function render(g, note) {
  const shown = [...g.word].map((l) => (g.guessed.includes(l) ? l.toUpperCase() : "_")).join(" ");
  const wrong = g.guessed.filter((l) => !g.word.includes(l)).map((l) => l.toUpperCase());
  const link = (l) => `https://github.com/${REPO}/issues/new?title=hangman%3A+guess+${l}&body=Just+press+Create.+A+bot+plays+your+letter+and+closes+this+issue.`;
  const keys = "abcdefghijklmnopqrstuvwxyz".split("").map((l) =>
    g.guessed.includes(l) ? `<code>${l.toUpperCase()}</code>` : `<a href="${link(l)}"><b>${l.toUpperCase()}</b></a>`
  );
  const rowsOf = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n).join(" &nbsp; "));
  return [
    "```text",
    gallows(g.misses),
    "",
    `  ${shown}`,
    "```",
    "",
    `**Misses:** ${g.misses} of ${MAX_MISSES}${wrong.length ? ` (${wrong.join(", ")})` : ""}${g.players.length ? ` &nbsp;·&nbsp; **Playing this round:** ${g.players.map((p) => `[${p}](https://github.com/${p})`).join(", ")}` : ""}`,
    "",
    "<p align=\"center\">",
    ...rowsOf(keys, 13).map((r) => `${r}<br>`),
    "</p>",
    "",
    `<sub>Click a letter, then press Create. A GitHub Action plays it and updates this board within a minute. Rounds played: ${g.games}, won by the crowd: ${g.wins}.${note ? ` ${note}` : ""}</sub>`,
  ].join("\n");
}

async function main() {
  let g = await load();
  const m = title.toLowerCase().match(/^hangman:\s*guess\s+([a-z])\s*$/);
  let reply;
  if (!m) {
    reply = "That title doesn't look like a guess. Use the letter links in the README.";
  } else if (g.guessed.includes(m[1])) {
    reply = `**${m[1].toUpperCase()}** was already played. Pick another letter on the profile.`;
  } else {
    const l = m[1];
    g.guessed.push(l);
    g.misses = misses(g);
    if (!g.players.includes(user)) g.players.push(user);
    const hit = g.word.includes(l);
    reply = hit ? `Nice, **${l.toUpperCase()}** is in the word.` : `No **${l.toUpperCase()}** in this one.`;
    if (solved(g)) {
      g.games += 1; g.wins += 1;
      g.last = `Last round: the crowd found **${g.word.toUpperCase()}**.`;
      reply += ` You finished it, the word was **${g.word.toUpperCase()}**. A new round has started.`;
      g = newGame(g);
    } else if (g.misses >= MAX_MISSES) {
      g.games += 1;
      g.last = `Last round: nobody got **${g.word.toUpperCase()}**.`;
      reply += ` That was the last miss, the word was **${g.word.toUpperCase()}**. A new round has started.`;
      g = newGame(g);
    }
  }
  await save(g);
  const md = await readFile("README.md", "utf8");
  const re = /(<!-- hangman:start -->)[\s\S]*?(<!-- hangman:end -->)/;
  await writeFile("README.md", md.replace(re, `$1\n${render(g, g.last)}\n$2`));
  await writeFile("hangman/reply.md", `${reply}\n\n[Back to the board](https://github.com/Shyam-Makwana#play-hangman-with-everyone)\n`);
}

if (process.argv[2] === "init") {
  const g = newGame(null);
  await save(g);
  const md = await readFile("README.md", "utf8");
  await writeFile("README.md", md.replace(/(<!-- hangman:start -->)[\s\S]*?(<!-- hangman:end -->)/, `$1\n${render(g)}\n$2`));
} else {
  await main();
}
