// SPDX-FileCopyrightText: 2026 4rtofl
//
// SPDX-License-Identifier: MPL-2.0

// Installs the APK on the running emulator and checks what 4rtofl/Gasho.Android#2 says of it, with a stand-in for
// gasho-hub on this machine: the registration, the list of sessions and a conversation, the app started again, the
// keyboard, the card of a permission, a link, the activity made anew, and a notification. What each check showed is kept
// as pictures, with the log.
//
//   node ci/emulator.mjs --apk <app-debug.apk> [--gpui target/gasho-gpui] [--out out] [--only pair,keyboard]
//
// All that the app draws is one surface, and its texts are not in the tree uiautomator reads: that a screen is the one
// meant shows by what a tap there sends to the hub. The places are those of the emulator's pixel_6 (411 x 914 dp): see
// the pictures when they moved. The stand-in is Gasho.GPUI's (scripts/web-host.ts), of the commit the app was built
// from (ci/fetch-sources.sh). It needs Node 24, and adb on the PATH.

import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const ROOT = path.resolve(import.meta.dirname, "..");
const { values: args } = parseArgs({
  options: {
    apk: { type: "string" },
    gpui: { type: "string", default: path.join(ROOT, "target", "gasho-gpui") },
    out: { type: "string", default: path.join(ROOT, "out") },
    only: { type: "string" },
  },
});
const { startWebHub } = await import(pathToFileURL(path.resolve(args.gpui, "scripts", "web-host.ts")).href);

const PACKAGE = "org.Artofl.gasho.canary";
const ACTIVITY = `${PACKAGE}/${PACKAGE}.GashoActivity`;
/** Where the shell keeps the settings (src/shell.rs), from the app's own folder. */
const CONFIG = "no_backup/config.json";
const LAUNCH = "-a android.intent.action.MAIN -c android.intent.category.LAUNCHER";
const CODE = "ABCD-2345";
/** This machine, as the emulator reaches it. */
const HOST = "10.0.2.2";
const NOW = Date.now();

/** Where a finger goes, in dp from the top left. */
const CODE_BOX = [65, 367];
const SERVER_URL = [205, 532];
const REGISTER = [205, 589];
const FIRST_SESSION = [205, 635];
const SECOND_SESSION = [205, 749];
/** In the conversation of s2: the last line of the answer, which is a link. */
const LINK = [120, 390];
/** Of a conversation's message box, from the bottom of what is seen of the window. */
const MESSAGE_ABOVE = 117;
const SEND_ABOVE = 72;
const SEND_FROM_RIGHT = 52;
/** The button 「拒否」 of the card of a permission, over the message box: from the left, and from the bottom of what is
 * seen of the window. */
const DENY = [116, 170];

mkdirSync(args.out, { recursive: true });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const adb = (argv, options = {}) => execFileSync("adb", argv, { encoding: "utf8", maxBuffer: 1 << 28, timeout: 120_000, ...options });
const shell = (command, options) => adb(["shell", command], options).trim();
/** For what may fail without the check failing. */
const tried = (act) => {
  try {
    return act();
  } catch {
    return "";
  }
};

async function until(what, holds, ms = 30_000) {
  const end = Date.now() + ms;
  for (;;) {
    const held = await holds();
    if (held) return held;
    assert.ok(Date.now() < end, `not in ${ms / 1000} s: ${what}`);
    await wait(500);
  }
}

// ── The log, read as it comes ────────────────────────────────────────────────
let log = "";
adb(["wait-for-device"]);
tried(() => adb(["logcat", "-G", "16M"]));
adb(["logcat", "-c"]);
writeFileSync(path.join(args.out, "logcat.txt"), "");
const logcat = spawn("adb", ["logcat", "-v", "threadtime"], { stdio: ["ignore", "pipe", "ignore"] });
logcat.stdout.setEncoding("utf8").on("data", (text) => {
  log += text;
  appendFileSync(path.join(args.out, "logcat.txt"), text);
});
const times = (pattern, from = 0) => log.slice(from).match(new RegExp(pattern, "g"))?.length ?? 0;
const CRASH = /PANIC at|ANR in org\.Artofl\.gasho|Process: org\.Artofl\.gasho|Fatal signal[^\n]*(?:rtofl|gasho)/;
/** What src/lib.rs writes once the window is open. */
const OPENED = "the window is open";

// ── The device ───────────────────────────────────────────────────────────────
const density = Number(/(\d+)\s*$/.exec(shell("wm density"))[1]) / 160;
const [width, height] = /(\d+)x(\d+)\s*$/.exec(shell("wm size")).slice(1).map(Number);
const pid = () => tried(() => shell(`pidof ${PACKAGE}`));
const tapPx = (x, y) => shell(`input tap ${Math.round(x)} ${Math.round(y)}`);
const tap = ([x, y]) => tapPx(x * density, y * density);
const keyboard = () => /mInputShown=true/.test(shell("dumpsys input_method"));
/** How much of the bottom of the window is not seen, in px, as gpui-mobile last told the app. */
const hiddenBelow = () => Number([...log.matchAll(/safe_area_insets updated: top=\d+ bottom=(\d+)/g)].at(-1)?.[1] ?? 0);

let step = "";
let shots = 0;
async function shot(name) {
  // The emulator's launcher often stops answering behind the app; the system's dialog for it covers the picture.
  tried(() => shell("am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS"));
  await wait(700);
  picture(name);
}
function picture(name) {
  shots += 1;
  const file = `${String(shots).padStart(2, "0")}-${step}-${name}.png`;
  writeFileSync(path.join(args.out, file), adb(["exec-out", "screencap", "-p"], { encoding: "buffer" }));
}

/** The keyboard is up, and the app told of it: how much of the window's bottom it hides, in px. */
async function keyboardUp() {
  await until("the keyboard is shown", keyboard);
  return until("the app is told of it", () => hiddenBelow() > height / 5 && hiddenBelow());
}
/** Types into the box at `at`. The first time, the keyboard takes seconds to start, and Android may lose what is typed
 * before it is there. */
async function type(at, text) {
  tap(at);
  await keyboardUp();
  await wait(1500);
  shell(`input text '${text}'`);
  await wait(1500);
  await putKeyboardAway();
}
/** Back closes the keyboard, and leaves the app where there is none. */
async function putKeyboardAway() {
  if (!keyboard()) return;
  shell("input keyevent KEYCODE_BACK");
  await until("the keyboard is put away", () => !keyboard());
  await wait(1500);
}

const inFront = () => tried(() => shell("dumpsys activity activities | grep topResumedActivity")).includes(PACKAGE);

const config = () => tried(() => shell(`run-as ${PACKAGE} cat ${CONFIG}`));
function keep(json) {
  shell(`run-as ${PACKAGE} sh -c 'mkdir -p no_backup && cat > ${CONFIG}'`, { input: json });
}
/** Starts the app anew, and waits for its first screen. */
async function start() {
  shell(`am force-stop ${PACKAGE}`);
  // As the launcher does: Back in a screen with nothing to go back to then leaves the activity in the background.
  await open(LAUNCH);
}
async function open(flags) {
  const from = log.length;
  shell(`am start -W ${flags} -n ${ACTIVITY}`);
  await until("the window is open", () => times(OPENED, from) > 0, 90_000);
  await wait(4000);
}

/** The nodes of the system's own screens, such as the dialog of a permission. */
function nodes() {
  const xml = tried(() => shell("uiautomator dump /sdcard/ui.xml > /dev/null && cat /sdcard/ui.xml"));
  return [...xml.matchAll(/<node [^>]*>/g)].map(([node]) => {
    const of = (name) => new RegExp(` ${name}="([^"]*)"`).exec(node)?.[1] ?? "";
    const [left, top, right, bottom] = (of("bounds").match(/\d+/g) ?? []).map(Number);
    return { id: of("resource-id"), text: of("text"), at: [(left + right) / 2, (top + bottom) / 2] };
  });
}
const node = (what, is, ms) => until(what, () => nodes().find(is), ms);

// ── The hub ──────────────────────────────────────────────────────────────────
const session = (id, title, status, minutes) => ({
  sessionId: id,
  cwd: "/home/a/web",
  title,
  status,
  // Launched from Gasho: the home screen lists no other.
  managed: true,
  gitBranch: "main",
  rcMode: "none",
  prLinks: [],
  lastActivityAt: NOW - minutes * 60_000,
  startedAt: NOW - 3_600_000,
});
const snapshot = {
  type: "snapshot",
  machines: [
    {
      id: "m1",
      name: "desk",
      connected: true,
      lastSeen: NOW,
      daemonVersion: "0.9.0",
      sessions: [session("s1", "ビルドを直す", "busy", 1), session("s2", "一覧を並べ替える", "idle", 20), session("s3", "試験を足す", "idle", 90)],
    },
  ],
  notifications: [],
  events: [],
  heartbeat: true,
};
const entry = (uuid, role, minutes, text) => ({
  uuid,
  ts: new Date(NOW - minutes * 60_000).toISOString(),
  role,
  blocks: [{ type: "text", text }],
});
const LINKED = "https://example.com/ci/runs/1";
const entries = [
  entry("u1", "user", 2, "ビルドが落ちています。直してください。"),
  entry("a1", "assistant", 1, `\`Cargo.lock\` のバージョンが合っていませんでした。\n\n- バージョンを合わせました\n- CI を流し直しています 🙏\n- ${LINKED}`),
];
/** The turns of the conversation, which a gasho-daemon of today tells too: the app shows it by pages then, where the card of
 * a permission takes the keys from the message box. The checks set `paged` for it; the others see it in one piece, as from
 * an older one. */
const turns = [{ index: 0, uuid: "u1", ts: entries[0].ts, endTs: entries[1].ts, prompt: entries[0].blocks[0].text, answer: "Cargo.lock のバージョンが合っていませんでした。" }];
let paged = false;
const device = { deviceId: "phone", token: `gasho-secret-${Math.random().toString(36).slice(2)}`, name: "Android" };
const hub = await startWebHub({
  device,
  code: CODE,
  snapshot,
  answer: (message) =>
    message.type === "transcript.get"
      ? { type: "transcript.page", machine: message.machine, sessionId: message.sessionId, entries, start: 0, total: entries.length, ...(paged && message.turns ? { turns } : {}) }
      : undefined,
});
const server = `http://${HOST}:${new URL(hub.url).port}`;
const asked = (route) => hub.asked.filter((one) => one.route === route).length;
const told = (type, id) => hub.connections.flat().filter((message) => message.type === type && message.sessionId === id);
const registered = (more = {}) => JSON.stringify({ server, ...device, ...more });
async function connects(before, what = "it connects") {
  await until(what, () => hub.connections.length > before, 60_000);
  await wait(5000);
}
async function startRegistered(more) {
  keep(registered(more));
  const before = hub.connections.length;
  await start();
  await connects(before);
}
async function openSession(at, id) {
  const before = told("transcript.get", id).length;
  tap(at);
  await until(`the session ${id} is opened`, () => told("transcript.get", id).length > before);
  await wait(3000);
}

// ── The checks, by the conditions of 4rtofl/Gasho.Android#2 ───────────────────
const checks = {
  // 完了の条件 1・2：登録の画面が出て、試験用のサーバーに登録できる
  async pair() {
    shell(`pm clear ${PACKAGE}`);
    await start();
    await shot("registration");
    await type(CODE_BOX, CODE.replace("-", ""));
    await shot("code");
    await type(SERVER_URL, server);
    await shot("filled");
    const before = hub.connections.length;
    tap(REGISTER);
    await until("the hub is asked to register it", () => asked("POST /api/pair") > 0);
    await connects(before);
    const saved = JSON.parse(config());
    assert.equal(saved.server, server);
    assert.equal(saved.token, device.token, "the token is kept");
    await shot("registered");
  },

  // 完了の条件 3：登録したあと、止めて開き直すとつながる（pair が残した設定のまま）
  async again() {
    assert.ok(config().includes(device.token), "it is registered (the check pair)");
    const [pairs, before] = [asked("POST /api/pair"), hub.connections.length];
    await start();
    await connects(before);
    assert.equal(asked("POST /api/pair"), pairs, "it does not register again");
    await shot("connected");
  },

  // 完了の条件 2：セッションの一覧と会話
  async sessions() {
    await startRegistered();
    await shot("list");
    await openSession(FIRST_SESSION, "s1");
    await shot("conversation");
  },

  // 完了の条件 4：入力欄を押すとキーボードが出て、入力欄が隠れない
  async keyboard() {
    await startRegistered();
    await openSession(SECOND_SESSION, "s2");
    tapPx(width / 2, height - hiddenBelow() - MESSAGE_ABOVE * density);
    const below = await keyboardUp();
    await wait(2000);
    await shot("keyboard");
    shell("input text hello");
    await wait(2000);
    await shot("typed");
    // Over the keyboard, where the button is only as the message box moved up with it.
    tapPx(width - SEND_FROM_RIGHT * density, height - below - SEND_ABOVE * density);
    await until("the message is sent", () => told("session.input", "s2").some(({ text }) => text === "hello"));
    await shot("sent");
  },

  // 完了の条件 4：作業中のセッションで、戻るボタンでキーボードを閉じても、もう一度「戻る」を押しても、作業は止まらない。
  // 閉じたあとに入力欄をもう一度押すと、キーボードがまた出る
  async reopen() {
    paged = true;
    await startRegistered();
    await openSession(FIRST_SESSION, "s1");
    const box = () => tapPx(width / 2, height - hiddenBelow() - MESSAGE_ABOVE * density);
    const interrupts = () => told("session.interrupt", "s1").length;
    const before = interrupts();
    const wrong = [];
    box();
    await keyboardUp();
    await wait(2000);
    await putKeyboardAway();
    await wait(2000);
    await shot("away");
    const away = interrupts();
    if (away > before) wrong.push("putting the keyboard away stopped the work (session.interrupt)");
    box();
    if (!(await keyboardUp().then(() => true, () => false))) wrong.push("the keyboard does not come back");
    await shot("pressed-again");
    await putKeyboardAway();
    await wait(2000);
    shell("input keyevent KEYCODE_BACK");
    await wait(3000);
    await shot("back-without-keyboard");
    say(`  reopen: in front after Back without the keyboard: ${inFront()}`);
    if (interrupts() > away) wrong.push("Back without the keyboard stopped the work (session.interrupt)");
    assert.ok(wrong.length === 0, wrong.join("; "));
  },

  // 許可の確認のカードが出た直後に「戻る」を押しても、拒否は送られず、カードが残る。拒否は、カードのボタンで送る
  async card() {
    paged = true;
    await startRegistered();
    await openSession(FIRST_SESSION, "s1");
    const [machine] = snapshot.machines;
    const [asking] = machine.sessions;
    const was = { ...asking };
    const ask = (id) => {
      const request = { id, toolName: "Bash", input: JSON.stringify({ command: "npm publish" }, null, 2), summary: "npm publish", at: Date.now() };
      Object.assign(asking, { status: "waiting", permissionRequests: [request] });
      hub.tell({ type: "machine", machine });
    };
    const answers = (id) => told("permission.answer", "s1").filter(({ permissionId }) => permissionId === id);
    const wrong = [];
    try {
      let id = "p1";
      ask(id);
      await wait(2000);
      await shot("asked");
      shell("input keyevent KEYCODE_BACK");
      await wait(3000);
      await shot("back");
      if (answers(id).length > 0) {
        wrong.push(`Back answered the permission: ${answers(id).map(({ decision }) => decision)}`);
        // For what the button does to be seen all the same.
        id = "p2";
        ask(id);
      }
      say(`  card: in front after Back: ${inFront()}`);
      if (!inFront()) {
        shell(`am start -W ${LAUNCH} -n ${ACTIVITY}`);
        await until("the app is in front again", inFront);
      }
      await wait(5000);
      await shot("kept");
      // Only a card still there has the button.
      tapPx(DENY[0] * density, height - hiddenBelow() - DENY[1] * density);
      await until("the button answers", () => answers(id).length > 0, 10_000).catch(({ message }) => wrong.push(message));
      if (answers(id).some(({ decision }) => decision !== "deny")) wrong.push(`the button answers ${answers(id).map(({ decision }) => decision)}`);
      await shot("denied");
    } finally {
      delete asking.permissionRequests;
      Object.assign(asking, was);
    }
    assert.ok(wrong.length === 0, wrong.join("; "));
  },

  // 会話のリンク：gpui-mobile はまだ開けない（URL をログに書くだけ）。押しても、落ちずに使い続けられる
  async link() {
    await startRegistered();
    await openSession(SECOND_SESSION, "s2");
    const [process, from] = [pid(), log.length];
    tap(LINK);
    await until("the link is pressed", () => log.slice(from).includes(`open_url(${LINKED})`));
    await wait(3000);
    assert.equal(pid(), process, "the same process after the link");
    await shot("pressed");
    say(`  link: in front after it: ${tried(() => shell("dumpsys window | grep mCurrentFocus"))}`);
  },

  // 完了の条件 5：Activity を作り直しても落ちず、つなぎ直して、そのあいだの会話が出る
  async relaunch() {
    await startRegistered();
    await openSession(FIRST_SESSION, "s1");
    const process = pid();
    const alive = (after) => assert.equal(pid(), process, `the same process after ${after}`);

    shell("settings put system accelerometer_rotation 0");
    for (const [rotation, name] of [[1, "landscape"], [0, "portrait"]]) {
      shell(`settings put system user_rotation ${rotation}`);
      await wait(5000);
      alive(name);
      await shot(name);
    }

    entries.push(entry("a2", "assistant", 0, "作り直しているあいだに、CI が通りました。"));
    const makesAnew = async (name, act) => {
      const [before, from] = [hub.connections.length, log.length];
      await act();
      await until(`the window is open again after ${name}`, () => times(OPENED, from) > 0, 60_000);
      await connects(before, `it connects again after ${name}`);
      alive(name);
      await shot(name);
    };
    await makesAnew("cleared-task", () => shell(`am start -W --activity-clear-task -n ${ACTIVITY}`));
    // Not among the manifest's configChanges: Android makes the activity anew.
    await makesAnew("font-scale", () => shell("settings put system font_scale 1.15"));
    await makesAnew("font-scale-back", () => shell("settings put system font_scale 1.0"));
    await shot("conversation");

    shell("input keyevent KEYCODE_HOME");
    await wait(5000);
    shell(`am start -W -n ${ACTIVITY}`);
    await wait(4000);
    alive("going home and back");
    await shot("back");
  },

  // 完了の条件 6：裏にあるあいだに知らせが届くと通知が出て、押すとそのセッションが開く
  async notify() {
    tried(() => shell(`pm revoke ${PACKAGE} android.permission.POST_NOTIFICATIONS`));
    tried(() => shell(`pm clear-permission-flags ${PACKAGE} android.permission.POST_NOTIFICATIONS user-set user-fixed`));
    await startRegistered({ notify: { enabled: true, kinds: ["done", "permission", "error"] } });
    const allow = await node("Android asks to allow the notifications", ({ id }) => id.endsWith(":id/permission_allow_button"));
    picture("asked");
    tapPx(...allow.at);
    await wait(2000);

    shell("input keyevent KEYCODE_HOME");
    await wait(3000);
    const notification = { id: "n1", machine: "m1", sessionId: "s2", at: Date.now(), kind: "done", title: "一覧を並べ替える", read: false };
    snapshot.notifications.push(notification);
    hub.tell({ type: "notification", notification });
    await until("the notification is shown", () => shell("dumpsys notification --noredact").includes("応答が終わりました"));
    shell("cmd statusbar expand-notifications");
    await wait(2000);
    const shown = await node("it is in the shade", ({ text }) => text.includes("応答が終わりました"));
    picture("shade");
    const before = told("transcript.get", "s2").length;
    tapPx(...shown.at);
    await until("its session is opened", () => told("transcript.get", "s2").length > before, 60_000);
    await wait(3000);
    await shot("opened");
  },
};

// ── Run ──────────────────────────────────────────────────────────────────────
const wanted = args.only?.split(",") ?? Object.keys(checks);
for (const name of wanted) assert.ok(checks[name], `--only knows ${Object.keys(checks).join(", ")}, not ${name}`);
const results = [];
const say = (line) => {
  console.log(line);
  results.push(line);
  writeFileSync(path.join(args.out, "result.txt"), `${results.join("\n")}\n`);
};

shell("settings put secure show_ime_with_hard_keyboard 1");
// The app is in the language the phone is set to, which it reads here: Japanese, as the texts the checks look for. The rest
// of the emulator stays in English, whose keyboard leaves what is typed as it is.
shell("su 0 setprop persist.sys.locale ja-JP");
assert.equal(shell("getprop persist.sys.locale"), "ja-JP", "the emulator is set to Japanese");
if (args.apk) adb(["install", "-r", args.apk], { timeout: 300_000 });
// Right after an install, Android may make a new app's activity anew once, as its resources' paths change.
await wait(15_000);
let failed = 0;
for (const name of wanted) {
  step = name;
  paged = false;
  const from = log.length;
  let why;
  try {
    await checks[name]();
  } catch (error) {
    why = error.message;
  }
  const crash = CRASH.exec(log.slice(from));
  if (crash) {
    const line = log.slice(from).split("\n").find((one) => CRASH.test(one));
    why = [why, `the app stopped: ${line}`].filter(Boolean).join("\n  ");
  }
  if (why !== undefined) {
    failed += 1;
    tried(() => picture("failed"));
  }
  say(why === undefined ? `✓ ${name}` : `✗ ${name}: ${why}`);
}
say(tried(() => shell(`dumpsys meminfo ${PACKAGE} | grep 'TOTAL PSS'`)));
writeFileSync(path.join(args.out, "hub.json"), JSON.stringify({ asked: hub.asked.map(({ route }) => route), connections: hub.connections }, null, 1));
logcat.kill();
await hub.close();
process.exit(failed === 0 ? 0 : 1);
