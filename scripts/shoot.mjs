// 촬영용 실행: yarn shoot
// 빌드한 뒤 같은 와이파이에서 접속할 수 있게 서버를 켜고, 같은 방으로 묶인 접속 주소를 보여 준다
// 포트는 PORT=3001, 방 이름은 ROOM=myroom 으로 바꿀 수 있다
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const NEXT = createRequire(import.meta.url).resolve("next/dist/bin/next");
const PORT = Number(process.env.PORT) || 3000;
const abc = "abcdefghjkmnpqrstuvwxyz23456789";
const ROOM = /^[A-Za-z0-9_-]{4,40}$/.test(process.env.ROOM || "") ? process.env.ROOM : [...randomBytes(10)].map((x) => abc[x % abc.length]).join("");

const built = spawnSync(process.execPath, [NEXT, "build"], { cwd: ROOT, stdio: "inherit" });
if (built.status !== 0) process.exit(built.status || 1);

const child = spawn(process.execPath, [NEXT, "start", "-H", "0.0.0.0", "-p", String(PORT)], { cwd: ROOT, stdio: ["inherit", "pipe", "inherit"] });
let shown = false;
child.stdout.on("data", (buf) => {
  process.stdout.write(buf);
  if (shown || !/Ready/i.test(String(buf))) return;
  shown = true;
  const ips = Object.values(os.networkInterfaces()).flat().filter((n) => n && n.family === "IPv4" && !n.internal).map((n) => n.address);
  console.log(`\n방 이름: ${ROOM}`);
  for (const host of [...ips, "localhost"]) {
    const base = `http://${host}:${PORT}`;
    console.log(`\n${host === "localhost" ? "이 노트북에서" : "같은 와이파이에서"}`);
    console.log(`  메인 화면  ${base}/?room=${ROOM}`);
    console.log(`  빔 화면    ${base}/beam?room=${ROOM}`);
    console.log(`  리모컨     ${base}/control?room=${ROOM}`);
  }
  console.log("");
});
child.on("exit", (code) => process.exit(code ?? 0));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
