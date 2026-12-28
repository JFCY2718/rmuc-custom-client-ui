// Build an offline Windows package from the current executable and verify every extracted file.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { project, prepareTraining, destination as trainingRoot } from "./prepare-training.mjs";
import { collectTerminalNotices, destination as licenseRoot } from "./collect-terminal-notices.mjs";
import { verifyTerminal } from "./terminal-integrity.mjs";
import { checkTrainingExample } from "./verify-training-example.mjs";
import { trainingIdentities } from "./start-training.mjs";

if (process.platform !== "win32")
  throw new Error("Use Windows x64 to produce the Windows desktop package.");
const title = "RMUC_CustomClient_2027";
const exe = title + ".exe";
const portable = title + "-portable";
const args = process.argv.slice(2);
const params = {};
for (let i = 0; i < args.length; i += 2) {
  const name = {
    "--node": "node",
    "--node-license": "nodeLicense",
    "--video-fixture": "videoFixture",
  }[args[i]];
  if (!name || !args[i + 1] || String(args[i + 1]).startsWith("--"))
    throw new Error(
      "Usage: npm run package:terminal -- [--video-fixture FILE] [--node PATH] [--node-license PATH]"
    );
  params[name] = path.resolve(args[i + 1]);
}
const exePath = path.join(project, exe);
if (!existsSync(exePath)) throw new Error("Build " + exe + " with rebuild.cmd first.");
const binary = readFileSync(exePath);
const offset = binary.length > 64 ? binary.readUInt32LE(60) : 0;
if (
  binary.toString("ascii", 0, 2) !== "MZ" ||
  offset + 6 > binary.length ||
  binary.readUInt32LE(offset) !== 0x4550 ||
  binary.readUInt16LE(offset + 4) !== 0x8664
)
  throw new Error("Expected a 64-bit Windows executable.");
const hash = (buffer) => createHash("sha256").update(buffer).digest("hex");
function inventory(root) {
  const files = [];
  function visit(directory) {
    for (const name of readdirSync(directory).sort()) {
      const file = path.join(directory, name);
      const info = lstatSync(file);
      if (info.isSymbolicLink()) throw new Error("Unexpected symbolic link " + file);
      if (info.isDirectory()) visit(file);
      else if (info.isFile())
        files.push({
          path: path.relative(root, file).split(path.sep).join("/"),
          bytes: info.size,
          sha256: hash(readFileSync(file)),
        });
      else throw new Error("Unexpected asset " + file);
    }
  }
  visit(root);
  return files;
}

const bundledVideo = !params.videoFixture;
params.videoFixture ??= path.join(project, "simulator/fixtures/arena27.hevc");
await checkTrainingExample();
const training = await prepareTraining(params);
if (bundledVideo) {
  const verified = JSON.parse(
    readFileSync(path.join(project, "simulator/fixtures/arena27.json"), "utf8")
  );
  const actual = training.videoFixture;
  if (
    !verified.fullDecodePassed ||
    actual.sha256 !== verified.sha256 ||
    actual.bytes !== verified.bytes ||
    actual.accessUnits !== verified.frames
  ) {
    throw new Error(
      "Arena video differs from the decoded reference. Verify the fixture before release."
    );
  }
}
const licenses = collectTerminalNotices();
if (licenses.missing?.length)
  throw new Error("Missing desktop license sources: see .tmp/terminal-licenses/missing.json");
const tmp = path.join(project, ".tmp");
const stage = mkdtempSync(path.join(tmp, "t27-"));
const output = path.join(stage, portable);
const extracted = path.join(stage, "单机 验收");
const archive = path.join(stage, portable + ".zip");
mkdirSync(output);
try {
  copyFileSync(exePath, path.join(output, exe));
  cpSync(trainingRoot, path.join(output, "training"), { recursive: true });
  cpSync(licenseRoot, path.join(output, "licenses"), { recursive: true });
  for (const [source, dest] of [
    ["scripts/release/start-training.mjs", "start-training.mjs"],
    ["scripts/release/terminal-integrity.mjs", "verify-terminal.mjs"],
    ["docs/guide/link-report.html", "链路报告.html"],
    ["docs/guide/现场核对单.pdf", "现场核对单.pdf"],
    ["simulator/fixtures/example-byte-layout.json", "示例/模拟字节布局.json"],
    ["simulator/fixtures/example-display.json", "示例/青色十字.json"],
    ["simulator/fixtures/sample-replay.zip", "示例/示例复盘.zip"],
    ["docs/development/RMUC_2027.md", "操作与验收.md"],
    ["docs/reference/official-resources-2027.json", "official-resources-2027.json"],
    ["src/assets/season27/NOTICE.md", "licenses/NOTICE-2027.md"],
    ["simulator/README-2027.md", "training/协议与模拟行为.md"],
    ["scripts/lab/single-pc-preflight.ps1", "tools/lab/single-pc-preflight.ps1"],
  ]) {
    const target = path.join(output, dest);
    mkdirSync(path.dirname(target), { recursive: true });
    copyFileSync(path.join(project, source), target);
  }
  const guide = readFileSync(path.join(project, "docs/guide/terminal-2027.html"), "utf8");
  const images = Array.from(
    guide.matchAll(/src="\.\.\/images\/([a-z]+-2027\.png)"/g),
    (match) => match[1]
  );
  if (
    images.length < 10 ||
    new Set(images).size !== images.length ||
    ["takeover", "driving", "submission", "connection"].some(
      (name) => !images.includes(name + "-2027.png")
    )
  )
    throw new Error("Missing or repeated help illustration");
  mkdirSync(path.join(output, "guide"));
  for (const image of images)
    copyFileSync(path.join(project, "docs/images", image), path.join(output, "guide", image));
  writeFileSync(
    path.join(output, "使用指南.html"),
    guide.replaceAll("../images/", "guide/").replaceAll("link-report.html", "链路报告.html"),
    "utf8"
  );
  const launcher = (id, rehearsal = false) =>
    [
      "@echo off",
      "setlocal EnableExtensions DisableDelayedExpansion",
      'set "NODE_OPTIONS="',
      'set "NODE_PATH="',
      id ? 'cd /d "%~dp0.."' : 'cd /d "%~dp0"',
      "if errorlevel 1 exit /b 1",
      '".\\training\\runtime\\node.exe" ".\\start-training.mjs"' +
        (rehearsal ? " --rehearsal" : "") +
        (id ? " --id=" + id : ""),
      'set "STATUS=%ERRORLEVEL%"',
      'if not "%STATUS%"=="0" pause',
      "exit /b %STATUS%",
    ].join("\r\n") + "\r\n";
  writeFileSync(path.join(output, "一键联调.cmd"), launcher(), "ascii");
  copyFileSync(path.join(project, "一键比赛演练.cmd"), path.join(output, "一键比赛演练.cmd"));
  writeFileSync(
    path.join(output, "校验文件.cmd"),
    [
      "@echo off",
      "setlocal",
      'cd /d "%~dp0"',
      "if errorlevel 1 exit /b 1",
      '".\\training\\runtime\\node.exe" ".\\verify-terminal.mjs"',
      'set "STATUS=%ERRORLEVEL%"',
      'if /i not "%~1"=="--quiet" pause',
      "exit /b %STATUS%",
      "",
    ].join("\r\n"),
    "ascii"
  );
  const profiles = path.join(output, "自选机体联调");
  const rehearsals = path.join(output, "自选机体比赛演练");
  mkdirSync(profiles);
  mkdirSync(rehearsals);
  for (const identity of trainingIdentities) {
    writeFileSync(path.join(profiles, identity.filename), launcher(identity.id), "ascii");
    writeFileSync(path.join(rehearsals, identity.filename), launcher(identity.id, true), "ascii");
  }
  writeFileSync(
    path.join(output, "打开控制页.url"),
    "[InternetShortcut]\r\nURL=http://127.0.0.1:18080/\r\n",
    "ascii"
  );
  const lines = [
    "RMUC 2027  自定义终端   /   Windows x64",
    "",
    "双击 使用指南.html 查看离线图解、常用按键、现场核对表和故障排查。",
    "双击 链路报告.html 查看两次七分钟键鼠和录像测试，或在诊断对比中打开一至两份客户端导出的诊断 JSON。",
    "在“现场核对”可填写并保存十二项设备记录。纸笔记录可直接打印 现场核对单.pdf。",
    "复制或解压到其他机器后，可双击 校验文件.cmd，检查客户端、视频、运行库和说明是否完整。",
    "先完整解压，再双击 " + exe + "。运行需要 WebView2。首次打开为离线演练。",
    "未锁定键鼠时，V 切换地图，Z 专注，R 准星，E 事件，C 指令，F 全屏。右上角可选择开局和复活等场景。",
    "",
    "比赛操作演练 · 只连接本机",
    "双击 一键比赛演练.cmd 启动红方 03，也可以先退出再进入 自选机体比赛演练 选择其他机位。",
    "等数据和画面就绪，点控制接管 → 指令与键鼠 → 终端图传，核对身份和来源，点确认接管演练。",
    "松开按键，回到本机位，按 F8 或点启动键鼠。按住 W 查看底栏和控制页实收帧。07 哨兵只允许指令。",
    "Esc 归零停发并释放鼠标，保留指令权限。按 C 核对指令。F10 撤销全部接管。重新启动须人工确认。",
    "",
    "一台电脑联调，无需安装 Node 或 Python",
    "双击 一键联调.cmd，保持命令窗口。自动启动红方 3 号本机 MQTT、合成图传和客户端。",
    "切换阵营或机体时先退出当前客户端，再从 自选机体联调 文件夹双击所需机体。共 10 个可选身份。",
    "双击 打开控制页.url 或访问 http://127.0.0.1:18080 可调整演练状态。关闭客户端后自动停止本次训练服务。",
    "图传样本独立循环，车辆运动与遥测无对应关系。画面解码需要系统支持 HEVC。",
    "启动前请先关闭此前启动的联调实例。此方式与下列手动方式任选其一。",
    "",
    "分步启动与调试",
    "1. 双击 training\\on.cmd，保留窗口。浏览器可打开 http://127.0.0.1:18080 调血量、阶段和回执。",
    "2. 设置 → 数据连接，选择 2027、本机模拟器、红方、03 步兵 1，端口 3333，连接本机 MQTT。",
    "3. 设置 → 视频图传，选择本机模拟器，连接本地图传。再双击 training\\video.cmd 发送合成图传。",
    "4. 视频默认运行 3 分钟，也可按 Ctrl+C 停止。双击 training\\off.cmd 停止 MQTT 对端。",
    "5. 诊断解码时可单独使用 training\\color-bars.cmd 发送低分辨率彩条，请先停止其他视频发送器。",
    "",
    "同一连接的遥测和录像可在停止录像后导出复盘包。选择 赛事复盘 → 导入记录，直接打开 ZIP。",
    "示例文件夹内的 示例复盘.zip 可直接导入，无需解压。示例使用加速模拟时钟和独立图传。",
    "青色十字.json 用于画面与准星，模拟字节布局.json 用于自定义数据，导入前请备份个人设置。",
    "也可分别导出 JSON 和视频。关闭程序后会清空本次内存中的记录，请确认文件已保存。",
    "",
    "实机接入 · 会向官方选手端发布控制指令，真实设备验收仍待完成",
    "先关闭训练服务，使用专用有线接口，按制作规范完成测试，不使用无线收发装置。先做预检和只读核对。",
    "断开只读连接，选择 2027 → 裁判系统（比赛控制）→ 核对阵营、编号 → 连接比赛终端。接入后仅接收。",
    "在官方选手端指定唯一键鼠来源。若保留官方键鼠，请选仅比赛指令。实机授权与启动必须手动操作。",
    "失联时执行队内停机流程，机体端须独立验证断流超时保护。物理断线或断电时无法保证归零帧送达。",
    "操作细节、项目依据、硬件验收和排错请看 操作与验收.md。第三方声明见 licenses 及 training 内许可文件。",
    "随附合成测试流为 " +
      training.videoFixture.source +
      "，共 " +
      training.videoFixture.accessUnits +
      " 个访问单元。",
  ];
  writeFileSync(path.join(output, "先读我.txt"), "\ufeff" + lines.join("\r\n") + "\r\n");
  const files = inventory(output);
  const manifest = {
    format: "rmuc-terminal/1",
    version: JSON.parse(readFileSync(path.join(project, "package.json"), "utf8")).version,
    executable: exe,
    fixture: training.videoFixture,
    files,
  };
  writeFileSync(path.join(output, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  const full = inventory(output);
  if (!full.some((item) => item.path === exe && item.sha256 === hash(binary)))
    throw new Error("Binary changed during packaging");
  // Windows PowerShell 5.1's CreateFromDirectory can use backslashes in
  // central-directory entries. Give every reader the same tree, and avoid
  // injecting temporary copy times and directory enumeration order into the ZIP.
  const stamp = Math.floor(lstatSync(exePath).mtimeMs / 2000) * 2;
  execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      String.raw`
        $ErrorActionPreference = 'Stop'
        Add-Type -AssemblyName System.IO.Compression
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        $prefix = [IO.Path]::GetFileName($env:RMUC_FROM) + '/'
        $stamp = [DateTimeOffset]::FromUnixTimeSeconds([long]$env:RMUC_ZIP_TIME)
        $paths = [IO.Directory]::GetFiles($env:RMUC_FROM, '*', [IO.SearchOption]::AllDirectories)
        [Array]::Sort($paths, [StringComparer]::Ordinal)
        $archive = [IO.Compression.ZipFile]::Open($env:RMUC_ZIP, [IO.Compression.ZipArchiveMode]::Create, [Text.Encoding]::UTF8)
        try {
          foreach ($file in $paths) {
            $name = $prefix + $file.Substring($env:RMUC_FROM.Length + 1).Replace([char]92, [char]47)
            $entry = $archive.CreateEntry($name, [IO.Compression.CompressionLevel]::Optimal)
            $entry.LastWriteTime = $stamp
            $inputFile = [IO.File]::OpenRead($file)
            try {
              $outputFile = $entry.Open()
              try { $inputFile.CopyTo($outputFile) } finally { $outputFile.Dispose() }
            } finally { $inputFile.Dispose() }
          }
        } finally { $archive.Dispose() }
        [IO.Compression.ZipFile]::ExtractToDirectory($env:RMUC_ZIP, $env:RMUC_TO, [Text.Encoding]::UTF8)
      `,
    ],
    {
      windowsHide: true,
      env: {
        ...process.env,
        RMUC_FROM: output,
        RMUC_ZIP: archive,
        RMUC_TO: extracted,
        RMUC_ZIP_TIME: String(stamp),
      },
      stdio: "inherit",
    }
  );
  const check = path.join(extracted, portable);
  if (JSON.stringify(inventory(check)) !== JSON.stringify(full))
    throw new Error("Archive differs from its source");
  const validation = verifyTerminal(check);
  if (validation.issues.length || validation.count !== files.length)
    throw new Error("Portable check failed: " + validation.issues.join(", "));
  const dest = path.join(project, portable + ".zip");
  const bytes = readFileSync(archive);
  renameSync(archive, dest);
  console.log(
    JSON.stringify(
      {
        zip: dest,
        bytes: bytes.length,
        fileCount: full.length,
        sha256: hash(bytes),
        exeSha256: hash(binary),
        fixture: training.videoFixture,
        licenses: licenses.summary,
        verified: true,
      },
      null,
      2
    )
  );
} finally {
  if (path.dirname(stage) === tmp && /^t27-[A-Za-z0-9]{6}$/.test(path.basename(stage)))
    rmSync(stage, { recursive: true, force: true, maxRetries: 3 });
}
