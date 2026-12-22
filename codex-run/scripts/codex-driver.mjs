import { execFileSync, spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOOPBACK_ADDR_RE = /^(127\.0\.0\.1|localhost|\[::1\]):(\d{1,5})$/i;

const DEFAULT_RPC_TIMEOUT_MS = 30_000;
const HEARTBEAT_INTERVAL_MS = 15_000;
const DELTA_ACTIVITY_THROTTLE_MS = 10_000;
const MAX_THREAD_LIST_PAGES = 100;

const KNOWN_FLAGS = new Set([
  "-h",
  "--help",
  "--cwd",
  "--branch",
  "--allow-subdir",
  "--skip-git-check",
  "--name",
  "--no-auto-name",
  "--resume",
  "--model",
  "--effort",
  "--access",
  "--approval",
  "--skill",
  "--prompt-file",
  "--prompt",
  "--out-dir",
  "--codex-js",
  "--rpc-timeout-ms",
  "--dry-run",
]);

const VALID_APPROVAL_POLICIES = new Set(["never", "on-request", "untrusted"]);
const VALID_EFFORTS = new Set(["low", "medium", "high", "xhigh", "max", "ultra", "persistent"]);

function printHelp() {
  console.log(`Usage: node codex-driver.mjs [options]

Options:
  --cwd <dir>              Target worktree / workspace root (default: current directory)
  --branch <name>          Assert current Git branch matches <name> before starting
  --allow-subdir           Allow --cwd to be a subdirectory inside a Git worktree
  --skip-git-check         Skip Git worktree / branch verification
  --name <title>           Explicit thread title (default on new threads: sync with current Antigravity dialog title)
  --no-auto-name           Do not auto-fetch current Antigravity dialog title
  --resume <id_or_name>    Resume an existing Codex thread in the same cwd by UUID or unique exact thread name
  --model <slug>           Model slug (default: gpt-6.3-astra)
  --effort <level>         Reasoning effort: low|medium|high|xhigh|max|ultra|persistent (default: max)
  --access <mode>          Access mode: full|workspace-write|read-only (default: full)
  --approval <policy>      Approval policy override: never|on-request|untrusted (default: never)
  --skill <name_or_path>   Inject Codex skill into turn input (repeatable, e.g. R4-dev-implement)
  --prompt-file <path>     UTF-8 Markdown/text file containing the prompt
  --prompt <text>          Inline prompt string (use --prompt-file for multi-line prompts)
  --out-dir <dir>          Directory for status.json, driver.log, and final_message.md
  --codex-js <path>        Explicit path to @openai/codex/bin/codex.js (or codex executable)
  --rpc-timeout-ms <ms>    Timeout in ms for control-plane JSON-RPC calls (default: 30000)
  --dry-run                Run pre-flight checks and print resolved configuration without launching Codex
  -h, --help               Show this help message
`);
}

function isKnownFlagToken(token) {
  if (KNOWN_FLAGS.has(token)) return true;
  const eqIdx = token.indexOf("=");
  return eqIdx > 0 && KNOWN_FLAGS.has(token.slice(0, eqIdx));
}

function parseArgs(argv) {
  const opts = {
    cwd: process.cwd(),
    branch: null,
    allowSubdir: false,
    skipGitCheck: false,
    name: null,
    noAutoName: false,
    resume: null,
    model: "gpt-6.3-astra",
    effort: "max",
    access: "full",
    approval: "never",
    skills: [],
    promptFile: null,
    prompt: null,
    outDir: null,
    codexJs: process.env.CODEX_JS_PATH || null,
    rpcTimeoutMs: DEFAULT_RPC_TIMEOUT_MS,
    dryRun: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const rawArg = argv[i];
    const eqIdx = rawArg.indexOf("=");
    const arg = eqIdx > 0 && rawArg.startsWith("-") ? rawArg.slice(0, eqIdx) : rawArg;
    const inlineVal = eqIdx > 0 && rawArg.startsWith("-") ? rawArg.slice(eqIdx + 1) : undefined;

    const requireNoInline = () => {
      if (inlineVal !== undefined) throw new Error(`Option ${arg} does not take a value`);
    };

    const next = ({ allowLeadingDash = false } = {}) => {
      let val;
      if (inlineVal !== undefined) {
        val = inlineVal;
      } else {
        if (i + 1 >= argv.length) throw new Error(`Missing value for ${arg}`);
        const candidate = argv[i + 1];
        if (isKnownFlagToken(candidate) || (!allowLeadingDash && candidate.startsWith("-"))) {
          throw new Error(`Missing value for ${arg} (got option "${candidate}")`);
        }
        i++;
        val = candidate;
      }
      if (val.trim() === "") {
        throw new Error(`Empty value for ${arg}`);
      }
      return val;
    };

    switch (arg) {
      case "-h":
      case "--help":
        requireNoInline();
        opts.help = true;
        break;
      case "--cwd":
        opts.cwd = next();
        break;
      case "--branch":
        opts.branch = next();
        break;
      case "--allow-subdir":
        requireNoInline();
        opts.allowSubdir = true;
        break;
      case "--skip-git-check":
        requireNoInline();
        opts.skipGitCheck = true;
        break;
      case "--name":
        opts.name = next({ allowLeadingDash: true });
        break;
      case "--no-auto-name":
        requireNoInline();
        opts.noAutoName = true;
        break;
      case "--resume":
        opts.resume = next();
        break;
      case "--model":
        opts.model = next();
        break;
      case "--effort":
        opts.effort = next();
        break;
      case "--access":
        opts.access = next();
        break;
      case "--approval":
        opts.approval = next();
        break;
      case "--skill":
        opts.skills.push(next());
        break;
      case "--prompt-file":
        opts.promptFile = next();
        break;
      case "--prompt":
        opts.prompt = next({ allowLeadingDash: true });
        break;
      case "--out-dir":
        opts.outDir = next();
        break;
      case "--codex-js":
        opts.codexJs = next();
        break;
      case "--rpc-timeout-ms": {
        const raw = next();
        const parsed = Number(raw);
        if (!Number.isInteger(parsed) || parsed < 1000) {
          throw new Error(`Invalid --rpc-timeout-ms "${raw}". Expected integer >= 1000.`);
        }
        opts.rpcTimeoutMs = parsed;
        break;
      }
      case "--dry-run":
        requireNoInline();
        opts.dryRun = true;
        break;
      default:
        throw new Error(`Unknown option: ${rawArg}`);
    }
  }

  if (opts.effort && !VALID_EFFORTS.has(opts.effort)) {
    throw new Error(
      `Invalid --effort "${opts.effort}". Expected one of: ${Array.from(VALID_EFFORTS).join(", ")}.`
    );
  }
  return opts;
}

function normalizePathCompare(p) {
  const stripped = String(p).replace(/^\\\\\?\\/, "");
  const resolved = path.resolve(stripped);
  return process.platform === "win32"
    ? resolved.replace(/\//g, "\\").replace(/\\+$/, "").toLowerCase()
    : resolved.replace(/\/+$/, "");
}

function isExistingFile(filePath) {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function isExistingDirectory(dirPath) {
  try {
    return fs.statSync(dirPath).isDirectory();
  } catch {
    return false;
  }
}

function isExecutableFile(filePath) {
  if (!isExistingFile(filePath)) return false;
  if (process.platform === "win32") return /\.exe$/i.test(filePath);
  try {
    fs.accessSync(filePath, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function getAbsolutePathEntries() {
  return (process.env.PATH || "")
    .split(path.delimiter)
    .map((s) => s.trim())
    .filter((s) => Boolean(s) && path.isAbsolute(s));
}

function resolveGitExecutable() {
  const exeName = process.platform === "win32" ? "git.exe" : "git";
  const candidates = getAbsolutePathEntries().map((dir) => path.join(dir, exeName));

  if (process.platform === "win32") {
    const pf = process.env.ProgramFiles || "C:\\Program Files";
    const pf86 = process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)";
    candidates.push(
      path.join(pf, "Git", "cmd", "git.exe"),
      path.join(pf, "Git", "bin", "git.exe"),
      path.join(pf86, "Git", "cmd", "git.exe")
    );
  }

  for (const candidate of candidates) {
    const resolved = path.resolve(candidate);
    if (isExecutableFile(resolved)) return resolved;
  }
  throw new Error(`Unable to locate trusted ${exeName} executable on absolute PATH entries.`);
}

function resolveCodexCommand(explicitCodexJs) {
  if (explicitCodexJs) {
    const resolved = path.resolve(explicitCodexJs);
    if (!isExistingFile(resolved)) {
      throw new Error(`Explicit Codex path does not exist or is not a file: ${resolved}`);
    }
    if (/\.[cm]?js$/i.test(resolved)) {
      return { command: process.execPath, args: [resolved, "app-server", "--stdio"], resolved };
    }
    if (process.platform === "win32" && !/\.exe$/i.test(resolved)) {
      throw new Error(`Explicit Codex path on Windows must be a .js script or .exe binary: ${resolved}`);
    }
    return { command: resolved, args: ["app-server", "--stdio"], resolved };
  }

  const jsCandidates = [];
  const exeCandidates = [];

  if (process.env.APPDATA && path.isAbsolute(process.env.APPDATA)) {
    jsCandidates.push(
      path.join(process.env.APPDATA, "npm", "node_modules", "@openai", "codex", "bin", "codex.js")
    );
  }

  for (const dir of getAbsolutePathEntries()) {
    jsCandidates.push(path.join(dir, "node_modules", "@openai", "codex", "bin", "codex.js"));
    jsCandidates.push(path.join(dir, "..", "lib", "node_modules", "@openai", "codex", "bin", "codex.js"));
    exeCandidates.push(path.join(dir, process.platform === "win32" ? "codex.exe" : "codex"));
  }

  for (const jsPath of jsCandidates) {
    const resolved = path.resolve(jsPath);
    if (isExistingFile(resolved)) {
      return { command: process.execPath, args: [resolved, "app-server", "--stdio"], resolved };
    }
  }

  for (const exePath of exeCandidates) {
    const resolved = path.resolve(exePath);
    if (isExecutableFile(resolved)) {
      return { command: resolved, args: ["app-server", "--stdio"], resolved };
    }
  }

  throw new Error(
    "Unable to locate Codex CLI (@openai/codex/bin/codex.js or native codex binary on PATH). Pass --codex-js <path>."
  );
}

function resolveAccessPolicy(accessMode, approvalOverride) {
  const approvalPolicy = approvalOverride || "never";
  if (!VALID_APPROVAL_POLICIES.has(approvalPolicy)) {
    throw new Error(
      `Invalid --approval policy "${approvalPolicy}". Expected never, on-request, or untrusted.`
    );
  }
  switch (accessMode) {
    case "full":
    case "danger-full-access":
      return {
        approvalPolicy,
        sandboxMode: "danger-full-access",
        expectedSandboxType: "dangerFullAccess",
        sandboxPolicy: { type: "dangerFullAccess" },
      };
    case "workspace-write":
      return {
        approvalPolicy,
        sandboxMode: "workspace-write",
        expectedSandboxType: "workspaceWrite",
        sandboxPolicy: null,
      };
    case "read-only":
      return {
        approvalPolicy,
        sandboxMode: "read-only",
        expectedSandboxType: "readOnly",
        sandboxPolicy: { type: "readOnly", networkAccess: false },
      };
    default:
      throw new Error(`Invalid --access mode "${accessMode}". Expected full, workspace-write, or read-only.`);
  }
}

function buildSanitizedChildEnv(baseEnv) {
  const clean = {};
  for (const [key, value] of Object.entries(baseEnv)) {
    if (value === undefined) continue;
    if (/^(ANTIGRAVITY_|AGY_|CODEX_JS_PATH$)/i.test(key)) continue;
    clean[key] = value;
  }
  return clean;
}

function isValidBareSkillName(name) {
  if (!name || name === "." || name === "..") return false;
  if (name.trim() !== name || /\s/.test(name)) return false;
  if (/^\.+$/.test(name) || name.endsWith(".")) return false;
  if (/[\\/:*?"<>|$\x00-\x1f\x7f]/.test(name)) return false;
  if (path.basename(name) !== name) return false;
  return true;
}

function collectSkillMatchesUnderRoot(rootDir, skillName, maxDepth = 3) {
  const matches = new Map();
  const visitedDirs = new Map();

  function walk(dir, depth) {
    if (depth > maxDepth) return;
    let realDir;
    try {
      if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return;
      realDir = fs.realpathSync(dir);
    } catch {
      return;
    }
    const prevDepth = visitedDirs.get(realDir);
    if (prevDepth !== undefined && prevDepth <= depth) return;
    visitedDirs.set(realDir, depth);

    if (prevDepth === undefined) {
      const candidate = path.join(dir, skillName, "SKILL.md");
      if (isExistingFile(candidate)) {
        try {
          const realFile = fs.realpathSync(candidate);
          if (!matches.has(realFile)) matches.set(realFile, candidate);
        } catch {
          const resolved = path.resolve(candidate);
          if (!matches.has(resolved)) matches.set(resolved, candidate);
        }
      }
    }
    if (depth === maxDepth) return;

    let entries;
    try {
      entries = fs.readdirSync(dir);
    } catch {
      return;
    }
    for (const entryName of entries) {
      if (entryName === ".git" || entryName === "node_modules") continue;
      walk(path.join(dir, entryName), depth + 1);
    }
  }

  walk(rootDir, 0);
  return [...matches.values()];
}

function resolveSkill(spec) {
  const raw = spec.trim();
  const isExplicitPath =
    raw.includes("/") || raw.includes("\\") || raw.toLowerCase().endsWith(".md");
  let skillPath = null;
  if (isExplicitPath) {
    skillPath = path.resolve(raw);
    if (isExistingDirectory(skillPath)) {
      skillPath = path.join(skillPath, "SKILL.md");
    } else if (path.basename(skillPath) !== "SKILL.md") {
      throw new Error(
        `Invalid --skill path "${spec}": explicit skill path must be an existing directory or a SKILL.md file.`
      );
    }
    if (!isExistingFile(skillPath)) {
      throw new Error(`Skill file not found for "${spec}": checked ${skillPath}`);
    }
  } else {
    const cleaned = raw.replace(/^\$/, "");
    if (!isValidBareSkillName(cleaned)) {
      throw new Error(
        `Invalid --skill name "${spec}". Expected a valid Codex skill name or an explicit SKILL.md path.`
      );
    }
    const codexHome =
      process.env.CODEX_HOME && path.isAbsolute(process.env.CODEX_HOME)
        ? process.env.CODEX_HOME
        : path.join(os.homedir(), ".codex");
    const codexSkillsRoot = path.join(codexHome, "skills");
    const codexDirect = path.join(codexSkillsRoot, cleaned, "SKILL.md");

    if (isExistingFile(codexDirect)) {
      skillPath = codexDirect;
    } else {
      const codexMatches = collectSkillMatchesUnderRoot(codexSkillsRoot, cleaned, 3);
      if (codexMatches.length > 1) {
        throw new Error(
          `Ambiguous Codex skill "${spec}" matched multiple files: ${codexMatches.join(", ")}. Pass an explicit SKILL.md path.`
        );
      }
      if (codexMatches.length === 1) {
        skillPath = codexMatches[0];
      }
    }

    if (!skillPath) {
      throw new Error(
        `Skill file not found for "${spec}": checked ${codexSkillsRoot} (including subdirectories)`
      );
    }
  }

  const head = fs.readFileSync(skillPath, "utf8").slice(0, 1000);
  const nameMatch = head.match(/^name:\s*["']?([^\r\n"']+)["']?\s*$/m);
  const name = nameMatch ? nameMatch[1].trim() : path.basename(path.dirname(skillPath));
  return { name, path: skillPath };
}

async function fetchAntigravityDialogTitle() {
  const rawAddr = (process.env.ANTIGRAVITY_LS_ADDRESS || "").trim();
  const token = (process.env.ANTIGRAVITY_CSRF_TOKEN || "").trim();
  const cid = (process.env.ANTIGRAVITY_CONVERSATION_ID || "").trim();
  if (!rawAddr || !token || !cid) return null;

  const addrMatch = LOOPBACK_ADDR_RE.exec(rawAddr);
  if (!addrMatch) return null;
  const port = Number(addrMatch[2]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  if (!UUID_RE.test(cid)) return null;

  try {
    const res = await fetch(`http://${rawAddr}/product.v1.ConversationService/GetConversation`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Connect-Protocol-Version": "1",
        "x-antigravity-csrf-token": token,
      },
      body: JSON.stringify({ conversationId: cid }),
      redirect: "error",
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const conv = data?.conversation || data;
    const title = (conv?.annotations?.title || conv?.state?.summary || "").trim();
    return title || null;
  } catch {
    return null;
  }
}

function checkGitWorktree(cwd, expectedBranch, allowSubdir, childEnv) {
  const gitExe = resolveGitExecutable();
  const gitTop = execFileSync(gitExe, ["rev-parse", "--show-toplevel"], {
    cwd,
    env: childEnv,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
  const gitBranch = execFileSync(gitExe, ["branch", "--show-current"], {
    cwd,
    env: childEnv,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();

  if (!allowSubdir && normalizePathCompare(gitTop) !== normalizePathCompare(cwd)) {
    throw new Error(
      `Worktree root mismatch: --cwd is "${cwd}", but git top-level is "${gitTop}" (pass --allow-subdir to override)`
    );
  }
  if (expectedBranch && gitBranch !== expectedBranch) {
    throw new Error(`Git branch mismatch: expected "${expectedBranch}", got "${gitBranch}"`);
  }
  return { gitTop: path.resolve(gitTop), gitBranch, gitExe };
}

function verifyEffectiveConfig(opts, accessCfg, worktreeDir, threadRes) {
  if (!threadRes?.cwd || normalizePathCompare(threadRes.cwd) !== normalizePathCompare(worktreeDir)) {
    throw new Error(`Effective cwd mismatch: requested "${worktreeDir}", got "${threadRes?.cwd ?? null}"`);
  }
  if (opts.model && threadRes.model !== opts.model) {
    throw new Error(`Effective model mismatch: requested "${opts.model}", got "${threadRes.model ?? null}"`);
  }
  if (opts.effort && threadRes.reasoningEffort !== opts.effort) {
    throw new Error(
      `Effective reasoningEffort mismatch: requested "${opts.effort}", got "${threadRes.reasoningEffort ?? null}"`
    );
  }
  if (threadRes.approvalPolicy !== accessCfg.approvalPolicy) {
    throw new Error(
      `Effective approvalPolicy mismatch: requested "${accessCfg.approvalPolicy}", got ${JSON.stringify(threadRes.approvalPolicy)}`
    );
  }
  if (threadRes.sandbox?.type !== accessCfg.expectedSandboxType) {
    throw new Error(
      `Effective sandbox mismatch: requested "${accessCfg.expectedSandboxType}", got ${JSON.stringify(threadRes.sandbox)}`
    );
  }
  if (accessCfg.expectedSandboxType === "readOnly" && threadRes.sandbox?.networkAccess !== false) {
    throw new Error(
      `Effective readOnly sandbox unexpectedly enables networkAccess: ${JSON.stringify(threadRes.sandbox)}`
    );
  }
}

function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === "EPERM";
  }
}

function acquireOutDirLock(lockPath, runId) {
  const payload = JSON.stringify(
    { pid: process.pid, runId, startedAt: new Date().toISOString() },
    null,
    2
  );
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fd = fs.openSync(lockPath, "wx");
      try {
        fs.writeFileSync(fd, payload, "utf8");
      } finally {
        fs.closeSync(fd);
      }
      return true;
    } catch (err) {
      if (err?.code !== "EEXIST") throw err;
      let existing = null;
      try {
        existing = JSON.parse(fs.readFileSync(lockPath, "utf8"));
      } catch {
        existing = null;
      }
      if (existing && isProcessAlive(existing.pid)) {
        throw new Error(
          `Output directory is locked by active codex-driver PID ${existing.pid} (runId=${existing.runId || "unknown"}). Use a separate --out-dir.`
        );
      }
      try {
        fs.rmSync(lockPath, { force: true });
      } catch {
        // retry will fail cleanly if another process recreated it
      }
    }
  }
  throw new Error(`Unable to acquire lock file: ${lockPath}`);
}

function releaseOutDirLock(lockPath, runId) {
  try {
    const raw = fs.readFileSync(lockPath, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed?.runId === runId) {
      fs.rmSync(lockPath, { force: true });
    }
  } catch {
    // ignore if already removed or owned by another run
  }
}

function writeFileAtomic(filePath, content) {
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, content, "utf8");
  try {
    fs.renameSync(tmpPath, filePath);
  } catch {
    // Fallback on Windows when an external reader briefly holds the target handle
    try {
      fs.writeFileSync(filePath, content, "utf8");
    } finally {
      try {
        fs.rmSync(tmpPath, { force: true });
      } catch {
        // ignore
      }
    }
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const runId = crypto.randomUUID();
  const sanitizedEnv = buildSanitizedChildEnv(process.env);
  const outDir = opts.outDir
    ? path.resolve(opts.outDir)
    : path.join(os.tmpdir(), `codex-driver-${Date.now()}-${runId.slice(0, 8)}`);

  const logPath = path.join(outDir, "driver.log");
  const statusPath = path.join(outDir, "status.json");
  const finalMsgPath = path.join(outDir, "final_message.md");
  const lockPath = path.join(outDir, "driver.lock");

  let lockHeld = false;
  let logStream = null;
  let logBroken = false;
  let heartbeatTimer = null;
  let child = null;
  let rl = null;
  let childExited = false;
  let shuttingDown = false;

  const nowIso = new Date().toISOString();
  const status = {
    runId,
    pid: process.pid,
    state: "starting",
    mode: opts.resume ? "resume" : "new",
    startedAt: nowIso,
    lastActivityAt: nowIso,
    lastHeartbeatAt: nowIso,
    lastEvent: "preflight",
    worktree: path.resolve(opts.cwd),
    branch: opts.branch || null,
    threadId: null,
    threadName: opts.name ? opts.name.trim() : null,
    titleSource: opts.name ? "explicit" : "none",
    turnId: null,
    requested: {
      model: opts.model,
      effort: opts.effort,
      access: opts.access,
      approvalPolicy: opts.approval,
      sandbox: null,
      skills: [],
    },
    effective: null,
    resumeBranchNote: null,
    agentMessageCount: 0,
    hasFinalMessage: false,
    lastCommentaryPreview: null,
    turnStatus: null,
    turnError: null,
    durationMs: null,
    completedAt: null,
    statusPath,
    logPath,
    finalMessagePath: finalMsgPath,
  };

  function flushStatusFile() {
    if (!lockHeld) return;
    writeFileAtomic(statusPath, JSON.stringify(status, null, 2));
  }

  function writeStatus(eventLabel) {
    const ts = new Date().toISOString();
    status.lastActivityAt = ts;
    status.lastHeartbeatAt = ts;
    if (eventLabel) status.lastEvent = eventLabel;
    flushStatusFile();
  }

  function logLine(tag, payload) {
    if (!logStream || logBroken || logStream.destroyed || logStream.writableEnded) return;
    const text = typeof payload === "string" ? payload : JSON.stringify(payload);
    try {
      logStream.write(`[${new Date().toISOString()}] [${tag}] ${text}\n`);
    } catch {
      logBroken = true;
    }
  }

  async function cleanupResources() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (rl) {
      try {
        rl.close();
      } catch {
        // ignore
      }
      rl = null;
    }
    if (child && !childExited) {
      try {
        if (!child.stdin.destroyed) child.stdin.end();
      } catch {
        // ignore
      }
      await new Promise((r) => setTimeout(r, 200));
      if (!childExited && !child.killed) {
        try {
          child.kill();
        } catch {
          // ignore
        }
      }
    }
    if (logStream && !logBroken && !logStream.destroyed && !logStream.writableEnded) {
      await new Promise((resolve) => {
        const done = () => resolve();
        logStream.once("error", done);
        logStream.end(done);
      });
    }
    if (lockHeld) {
      releaseOutDirLock(lockPath, runId);
      lockHeld = false;
    }
  }

  const onSignal = (sig) => {
    shuttingDown = true;
    status.state = "failed";
    status.turnError = `Interrupted by signal ${sig}`;
    status.completedAt = new Date().toISOString();
    try {
      writeStatus(`signal:${sig}`);
    } catch {
      // ignore
    }
    if (lockHeld) {
      releaseOutDirLock(lockPath, runId);
      lockHeld = false;
    }
    if (child && !childExited && !child.killed) {
      try {
        child.kill();
      } catch {
        // ignore
      }
    }
    process.exit(130);
  };
  process.once("SIGINT", onSignal);
  process.once("SIGTERM", onSignal);

  if (!opts.dryRun) {
    fs.mkdirSync(outDir, { recursive: true });
    acquireOutDirLock(lockPath, runId);
    lockHeld = true;
    fs.rmSync(finalMsgPath, { force: true });
    logStream = fs.createWriteStream(logPath, { flags: "w", encoding: "utf8" });
    logStream.on("error", () => {
      logBroken = true;
    });
    writeStatus("preflight");
  }

  try {
    const worktreeDir = path.resolve(opts.cwd);
    status.worktree = worktreeDir;
    if (!fs.existsSync(worktreeDir) || !fs.statSync(worktreeDir).isDirectory()) {
      throw new Error(`--cwd directory does not exist: ${worktreeDir}`);
    }

    const codexCmd = resolveCodexCommand(opts.codexJs);
    const accessCfg = resolveAccessPolicy(opts.access, opts.approval);
    status.requested.approvalPolicy = accessCfg.approvalPolicy;
    status.requested.sandbox = accessCfg.sandboxMode;

    const resolvedSkills = opts.skills.map(resolveSkill);
    status.requested.skills = resolvedSkills.map((s) => s.name);

    let gitInfo = { gitTop: worktreeDir, gitBranch: null, gitExe: null };
    if (!opts.skipGitCheck) {
      gitInfo = checkGitWorktree(worktreeDir, opts.branch, opts.allowSubdir, sanitizedEnv);
    }
    const currentBranch = gitInfo.gitBranch || opts.branch || null;
    status.branch = currentBranch;

    let promptText = "";
    if (opts.promptFile) {
      const pf = path.resolve(opts.promptFile);
      if (!isExistingFile(pf)) throw new Error(`--prompt-file does not exist: ${pf}`);
      promptText = fs.readFileSync(pf, "utf8").trim();
    } else if (opts.prompt) {
      promptText = opts.prompt.trim();
    } else if (!opts.dryRun) {
      throw new Error("Either --prompt-file <path> or --prompt <text> is required.");
    }

    if (!opts.dryRun && !promptText) {
      throw new Error("Prompt text is empty.");
    }

    let targetThreadName = opts.name ? opts.name.trim() : null;
    let titleSource = targetThreadName ? "explicit" : "none";
    if (!targetThreadName && !opts.resume && !opts.noAutoName) {
      const autoTitle = await fetchAntigravityDialogTitle();
      if (autoTitle) {
        targetThreadName = autoTitle;
        titleSource = "antigravity_dialog";
      }
    }
    status.threadName = targetThreadName;
    status.titleSource = titleSource;

    if (opts.dryRun) {
      console.log(
        JSON.stringify(
          {
            dryRun: true,
            runId,
            codexCommand: codexCmd,
            gitExecutable: gitInfo.gitExe,
            worktree: worktreeDir,
            gitTop: gitInfo.gitTop,
            gitBranch: gitInfo.gitBranch,
            resume: opts.resume,
            targetThreadName,
            titleSource,
            model: opts.model,
            effort: opts.effort,
            access: accessCfg,
            rpcTimeoutMs: opts.rpcTimeoutMs,
            skills: resolvedSkills,
            promptLength: promptText.length,
            strippedEnvKeys: Object.keys(process.env).filter((k) => !(k in sanitizedEnv)),
            outDir,
          },
          null,
          2
        )
      );
      return;
    }

    let lastDeltaFlushMs = 0;
    function touchDeltaActivity() {
      const now = Date.now();
      const ts = new Date(now).toISOString();
      status.lastActivityAt = ts;
      status.lastHeartbeatAt = ts;
      if (now - lastDeltaFlushMs >= DELTA_ACTIVITY_THROTTLE_MS) {
        lastDeltaFlushMs = now;
        try {
          flushStatusFile();
        } catch {
          // ignore transient status flush error
        }
      }
    }

    writeStatus("spawning");

    heartbeatTimer = setInterval(() => {
      status.lastHeartbeatAt = new Date().toISOString();
      try {
        flushStatusFile();
      } catch {
        // ignore transient status flush error
      }
    }, HEARTBEAT_INTERVAL_MS);
    heartbeatTimer.unref();

    child = spawn(codexCmd.command, codexCmd.args, {
      cwd: worktreeDir,
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
      env: sanitizedEnv,
    });

    child.stderr.on("data", (chunk) => {
      const text = chunk.toString("utf8").trimEnd();
      if (text) logLine("stderr", text);
    });

    let nextId = 1;
    const pending = new Map();
    let primaryThreadId = null;
    let primaryTurnId = null;
    let effectiveConfigVerified = false;
    let turnStartPending = false;
    let turnStartDispatched = false;
    let turnCompleted = false;
    let turnSettled = false;
    const preTurnBuffer = [];
    const knownSubagentThreadIds = new Set();
    const agentMessages = [];
    const deltaByItem = new Map();

    let resolveTurnDone;
    let rejectTurnDone;
    const turnDonePromise = new Promise((res, rej) => {
      resolveTurnDone = res;
      rejectTurnDone = rej;
    });
    // Prevent Node.js UnhandledPromiseRejection if child exits before turnDonePromise is awaited
    turnDonePromise.catch(() => {});

    function rejectAllPending(err) {
      for (const [, entry] of pending) {
        clearTimeout(entry.timer);
        entry.reject(err);
      }
      pending.clear();
    }

    function failChildTransport(err) {
      rejectAllPending(err);
      if (!turnCompleted && !turnSettled && !shuttingDown) {
        turnSettled = true;
        rejectTurnDone(err);
      }
    }

    function sendJson(obj) {
      if (childExited || child.stdin.destroyed || !child.stdin.writable) {
        throw new Error("Cannot write JSON-RPC message: codex app-server stdin is closed.");
      }
      child.stdin.write(JSON.stringify(obj) + "\n");
    }

    function callRpc(method, params, timeoutMs = opts.rpcTimeoutMs) {
      if (childExited) {
        return Promise.reject(new Error(`Cannot call RPC ${method}: codex app-server has already exited.`));
      }
      const id = nextId++;
      logLine("rpc->server", { id, method });
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          if (pending.delete(id)) {
            logLine("rpc_timeout", { id, method, timeoutMs });
            reject(new Error(`RPC ${method} timed out after ${timeoutMs}ms`));
          }
        }, timeoutMs);
        timer.unref?.();

        pending.set(id, { method, resolve, reject, timer });
        try {
          sendJson({ jsonrpc: "2.0", id, method, params });
        } catch (err) {
          clearTimeout(timer);
          pending.delete(id);
          reject(err);
        }
      });
    }

    function isPrimaryTurnEvent(params) {
      if (!turnStartDispatched || !primaryThreadId || !primaryTurnId) return false;
      if (params?.threadId !== primaryThreadId) return false;
      return params?.turnId === primaryTurnId;
    }

    function isTrackedExecutionThread(threadId, turnId) {
      if (!threadId || !primaryThreadId || !primaryTurnId) return false;
      if (threadId === primaryThreadId) {
        return !turnId || turnId === primaryTurnId;
      }
      return knownSubagentThreadIds.has(threadId);
    }

    const TRUSTABLE_COLLAB_TOOLS = new Set([
      "spawnAgent",
      "resumeAgent",
      "sendInput",
      "sendMessage",
      "followupTask",
    ]);
    const TRUSTABLE_SUBAGENT_ACTIVITY_KINDS = new Set(["started", "interacted"]);

    function registerSubagentFromItem(item, { completed = false } = {}) {
      if (!item || typeof item !== "object") return;
      if (item.type === "collabAgentToolCall") {
        if (!completed || item.status !== "completed" || !TRUSTABLE_COLLAB_TOOLS.has(item.tool)) {
          return;
        }
        if (!Array.isArray(item.receiverThreadIds)) return;
        const states = item.agentsStates && typeof item.agentsStates === "object" ? item.agentsStates : null;
        for (const tid of item.receiverThreadIds) {
          if (typeof tid !== "string" || !tid || tid === primaryThreadId) continue;
          const agentStatus = states?.[tid]?.status;
          if (agentStatus === "notFound" || agentStatus === "shutdown") continue;
          knownSubagentThreadIds.add(tid);
        }
      } else if (
        item.type === "subAgentActivity" &&
        TRUSTABLE_SUBAGENT_ACTIVITY_KINDS.has(item.kind) &&
        typeof item.agentThreadId === "string" &&
        item.agentThreadId &&
        item.agentThreadId !== primaryThreadId
      ) {
        knownSubagentThreadIds.add(item.agentThreadId);
      }
    }

    function selectBestFinalText(completedTurn, allowNullPhaseFallback) {
      const merged = new Map();
      let anonIdx = 0;

      for (const m of agentMessages) {
        const key = m.id ? `id:${m.id}` : `anon:${anonIdx++}`;
        merged.set(key, m);
      }

      if (Array.isArray(completedTurn?.items)) {
        for (const it of completedTurn.items) {
          if (it?.type === "agentMessage" && typeof it.text === "string" && it.text.trim()) {
            const key = it.id ? `id:${it.id}` : `anon:${anonIdx++}`;
            const prev = merged.get(key);
            if (!prev || it.text.length > (prev.text?.length || 0)) {
              merged.set(key, { id: it.id ?? null, phase: it.phase ?? prev?.phase ?? null, text: it.text });
            }
          }
        }
      }

      const candidates = Array.from(merged.values());
      const explicitFinals = candidates.filter((m) => m.phase === "final_answer" && m.text.trim());
      if (explicitFinals.length > 0) {
        return explicitFinals[explicitFinals.length - 1].text.trim();
      }

      if (allowNullPhaseFallback) {
        const unknownPhase = candidates.filter((m) => m.phase === null && m.text.trim());
        if (unknownPhase.length > 0) {
          return unknownPhase[unknownPhase.length - 1].text.trim();
        }
      }

      return "";
    }

    const autoAcceptPolicyEnabled =
      (opts.access === "full" || opts.access === "danger-full-access") &&
      accessCfg.approvalPolicy === "never";

    function canAutoApproveRequest(params) {
      if (!autoAcceptPolicyEnabled) return false;
      if (!effectiveConfigVerified || !turnStartDispatched || turnCompleted || !primaryTurnId) return false;
      const reqThreadId = params?.threadId || params?.conversationId || null;
      const reqTurnId = params?.turnId || null;
      return isTrackedExecutionThread(reqThreadId, reqTurnId);
    }

    const BUFFERABLE_TURN_METHODS = new Set([
      "turn/started",
      "turn/completed",
      "item/started",
      "item/completed",
      "item/agentMessage/delta",
      "item/reasoning/textDelta",
      "item/reasoning/summaryTextDelta",
      "item/commandExecution/outputDelta",
      "item/fileChange/outputDelta",
      "command/exec/outputDelta",
      "process/outputDelta",
    ]);

    function handleNotification(method, params, { fromBuffer = false } = {}) {
      if (
        !fromBuffer &&
        turnStartPending &&
        !primaryTurnId &&
        primaryThreadId &&
        params?.threadId === primaryThreadId &&
        BUFFERABLE_TURN_METHODS.has(method)
      ) {
        preTurnBuffer.push({ method, params });
        return;
      }

      if (method === "thread/started") {
        const th = params?.thread;
        if (
          th?.id &&
          th?.parentThreadId &&
          (th.parentThreadId === primaryThreadId || knownSubagentThreadIds.has(th.parentThreadId))
        ) {
          knownSubagentThreadIds.add(th.id);
        }
        return;
      }

      if (method === "item/agentMessage/delta") {
        if (isPrimaryTurnEvent(params) && params?.itemId && typeof params.delta === "string") {
          deltaByItem.set(params.itemId, (deltaByItem.get(params.itemId) || "") + params.delta);
          touchDeltaActivity();
        }
        return;
      }

      if (
        method === "item/reasoning/textDelta" ||
        method === "item/reasoning/summaryTextDelta" ||
        method === "item/commandExecution/outputDelta" ||
        method === "item/fileChange/outputDelta" ||
        method === "command/exec/outputDelta" ||
        method === "process/outputDelta"
      ) {
        if (isTrackedExecutionThread(params?.threadId, params?.turnId)) {
          touchDeltaActivity();
        }
        return;
      }

      if (method === "turn/started") {
        if (params?.threadId === primaryThreadId && primaryTurnId && params?.turn?.id === primaryTurnId) {
          logLine("turn/started", { threadId: params?.threadId, turnId: params?.turn?.id });
          writeStatus("turn/started");
        } else if (knownSubagentThreadIds.has(params?.threadId)) {
          logLine("sub:turn/started", { threadId: params?.threadId, turnId: params?.turn?.id });
        }
        return;
      }

      if (method === "item/started") {
        const isMain = isPrimaryTurnEvent(params);
        const isSub = knownSubagentThreadIds.has(params?.threadId);
        if (!isMain && !isSub) return;
        const tag = isMain ? "main" : `sub:${String(params?.threadId || "").slice(-6)}`;
        const item = params?.item || {};
        registerSubagentFromItem(item, { completed: false });
        if (item.type === "commandExecution") {
          logLine(`${tag}:cmd_start`, String(item.command || "").slice(0, 180));
          writeStatus(`${tag}:cmd_start`);
        } else if (item.type === "collabAgentToolCall") {
          logLine(`${tag}:collab_start`, { tool: item.tool, receivers: item.receiverThreadIds });
          writeStatus(`${tag}:collab:${item.tool}`);
        }
        return;
      }

      if (method === "item/completed") {
        const isMain = isPrimaryTurnEvent(params);
        const isSub = knownSubagentThreadIds.has(params?.threadId);
        if (!isMain && !isSub) return;
        const tag = isMain ? "main" : `sub:${String(params?.threadId || "").slice(-6)}`;
        const item = params?.item || {};
        registerSubagentFromItem(item, { completed: true });
        if (item.type === "agentMessage" && isMain) {
          const text =
            (typeof item.text === "string" && item.text) ||
            (Array.isArray(item.content) ? item.content.map((c) => c.text || "").join("") : "") ||
            deltaByItem.get(item.id) ||
            "";
          if (text.trim()) {
            const phase = item.phase ?? null;
            agentMessages.push({ id: item.id ?? null, phase, text });
            status.agentMessageCount = agentMessages.length;
            if (phase === "commentary" || phase === "partial_answer") {
              status.lastCommentaryPreview = text.trim().slice(0, 200);
            } else if (phase === "final_answer") {
              const best = selectBestFinalText(null, false);
              if (best) {
                writeFileAtomic(finalMsgPath, best + "\n");
                status.hasFinalMessage = true;
              }
            }
            logLine("main:agentMessage", { phase, length: text.length, preview: text.slice(0, 200) });
            writeStatus(`agentMessage:${phase || "unknown"}`);
          }
        } else if (item.type === "commandExecution") {
          logLine(`${tag}:cmd_done`, { exitCode: item.exitCode, durationMs: item.durationMs });
          writeStatus(`${tag}:cmd_done(exit=${item.exitCode})`);
        } else if (item.type === "fileChange") {
          const changes = (item.changes || []).map((c) => `${c.kind?.type || c.kind}:${c.path}`);
          logLine(`${tag}:fileChange`, changes);
          writeStatus(`${tag}:fileChange(${changes.length})`);
        } else if (item.type === "collabAgentToolCall") {
          logLine(`${tag}:collab_done`, { tool: item.tool, status: item.status });
          writeStatus(`${tag}:collab_done:${item.tool}`);
        }
        return;
      }

      if (method === "thread/name/updated") {
        if (params?.threadId === primaryThreadId) {
          logLine("thread/name/updated", params);
        }
        return;
      }

      if (
        method === "error" ||
        method === "warning" ||
        method === "configWarning" ||
        method === "guardianWarning"
      ) {
        logLine(method, params);
        return;
      }

      if (method === "turn/completed") {
        logLine("turn/completed", {
          threadId: params?.threadId,
          turnId: params?.turn?.id,
          status: params?.turn?.status,
          durationMs: params?.turn?.durationMs,
        });
        if (
          turnStartDispatched &&
          primaryThreadId &&
          primaryTurnId &&
          params?.threadId === primaryThreadId &&
          params?.turn?.id === primaryTurnId &&
          !turnSettled
        ) {
          turnCompleted = true;
          turnSettled = true;
          resolveTurnDone(params.turn);
        }
      }
    }

    child.stdin.on("error", (err) => {
      const wrapped = new Error(`codex app-server stdin error: ${err?.message || err}`);
      logLine("stdin_error", wrapped.message);
      if (!shuttingDown && !turnCompleted) {
        failChildTransport(wrapped);
      }
    });

    function activatePrimaryTurn(turnId) {
      if (!turnId || primaryTurnId) return;
      primaryTurnId = turnId;
      turnStartPending = false;
      turnStartDispatched = true;
      status.turnId = primaryTurnId;
      const buffered = preTurnBuffer.splice(0, preTurnBuffer.length);
      for (const evt of buffered) {
        handleNotification(evt.method, evt.params, { fromBuffer: true });
      }
    }

    rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
    rl.on("line", (line) => {
      if (!line.trim()) return;
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        logLine("non_json_stdout", line.slice(0, 300));
        return;
      }

      if (msg.id !== undefined && !msg.method) {
        const entry = pending.get(msg.id);
        if (entry) {
          clearTimeout(entry.timer);
          pending.delete(msg.id);
          if (msg.error) {
            logLine("rpc_error", { id: msg.id, method: entry.method, error: msg.error });
            entry.reject(new Error(`RPC ${entry.method} failed: ${JSON.stringify(msg.error)}`));
          } else {
            if (entry.method === "turn/start" && msg.result?.turn?.id) {
              activatePrimaryTurn(msg.result.turn.id);
            }
            entry.resolve(msg.result);
          }
        }
        return;
      }

      if (msg.id !== undefined && msg.method) {
        try {
          if (
            msg.method === "item/commandExecution/requestApproval" ||
            msg.method === "item/fileChange/requestApproval"
          ) {
            const decision = canAutoApproveRequest(msg.params) ? "accept" : "decline";
            logLine("server_request", {
              id: msg.id,
              method: msg.method,
              threadId: msg.params?.threadId ?? null,
              turnId: msg.params?.turnId ?? null,
              action: decision,
            });
            sendJson({ jsonrpc: "2.0", id: msg.id, result: { decision } });
          } else if (msg.method === "execCommandApproval" || msg.method === "applyPatchApproval") {
            const allowed = canAutoApproveRequest(msg.params);
            const action = allowed ? "approved" : "denied";
            logLine("server_request", {
              id: msg.id,
              method: msg.method,
              conversationId: msg.params?.conversationId ?? null,
              action,
            });
            const legacyDecision = allowed
              ? "approved"
              : { denied: { rejection: "Declined by non-interactive codex-driver policy" } };
            sendJson({ jsonrpc: "2.0", id: msg.id, result: { decision: legacyDecision } });
          } else if (msg.method === "item/permissions/requestApproval") {
            logLine("server_request", {
              id: msg.id,
              method: msg.method,
              threadId: msg.params?.threadId ?? null,
              turnId: msg.params?.turnId ?? null,
              action: "empty_permission_grant",
            });
            sendJson({
              jsonrpc: "2.0",
              id: msg.id,
              result: { permissions: {}, scope: "turn" },
            });
          } else {
            logLine("server_request", {
              id: msg.id,
              method: msg.method,
              action: "unsupported:-32601",
            });
            sendJson({
              jsonrpc: "2.0",
              id: msg.id,
              error: {
                code: -32601,
                message: `Non-interactive driver cannot handle server request: ${msg.method}`,
              },
            });
          }
        } catch (err) {
          logLine("server_request_reply_error", String(err?.message || err));
        }
        return;
      }

      if (msg.method) {
        handleNotification(msg.method, msg.params);
      }
    });

    rl.on("close", () => {
      if (!shuttingDown && !turnCompleted) {
        const err = new Error("codex app-server stdout closed before turn/completed");
        logLine("stdout_closed", err.message);
        failChildTransport(err);
      }
    });

    child.on("error", (err) => {
      childExited = true;
      const wrapped = new Error(`codex app-server process error: ${err?.message || err}`);
      logLine("child_error", wrapped.message);
      failChildTransport(wrapped);
    });

    child.on("exit", (code, signal) => {
      childExited = true;
      logLine("child_exit", { code, signal, shuttingDown, turnCompleted });
      const exitErr = new Error(
        `codex app-server exited before turn/completed (code=${code}, signal=${signal})`
      );
      failChildTransport(exitErr);
    });

    const initRes = await callRpc("initialize", {
      clientInfo: {
        name: "antigravity-codex-driver",
        title: "Antigravity Codex Driver",
        version: "1.3.0",
      },
      capabilities: {
        experimentalApi: true,
      },
    });
    sendJson({ jsonrpc: "2.0", method: "initialized", params: {} });
    logLine("initialized", { userAgent: initRes?.userAgent });

    let threadRes;
    if (opts.resume) {
      const resumeSpec = opts.resume.trim();
      let resumeId = resumeSpec;

      if (UUID_RE.test(resumeSpec)) {
        const readBefore = await callRpc("thread/read", {
          threadId: resumeSpec,
          includeTurns: false,
        });
        const existing = readBefore?.thread;
        if (!existing) {
          throw new Error(`Codex thread not found: ${resumeSpec}`);
        }
        if (!existing.cwd || normalizePathCompare(existing.cwd) !== normalizePathCompare(worktreeDir)) {
          throw new Error(
            `Refusing to resume thread ${resumeSpec}: thread cwd "${existing.cwd ?? ""}" does not match --cwd "${worktreeDir}"`
          );
        }
        if (currentBranch && existing.gitInfo?.branch && existing.gitInfo.branch !== currentBranch) {
          status.resumeBranchNote = {
            recordedCreationBranch: existing.gitInfo.branch,
            currentBranch,
          };
          logLine("resume_uuid_branch_note", {
            threadId: resumeSpec,
            ...status.resumeBranchNote,
          });
        }
      } else {
        const sameCwdById = new Map();
        const branchMatchById = new Map();
        let cursor = null;

        for (let page = 0; page < MAX_THREAD_LIST_PAGES; page++) {
          const listRes = await callRpc("thread/list", {
            searchTerm: resumeSpec,
            cwd: worktreeDir,
            archived: false,
            useStateDbOnly: true,
            limit: 50,
            ...(cursor ? { cursor } : {}),
          });

          for (const t of listRes?.data || []) {
            if (
              t?.id &&
              t.name === resumeSpec &&
              t.cwd &&
              normalizePathCompare(t.cwd) === normalizePathCompare(worktreeDir)
            ) {
              sameCwdById.set(t.id, t);
              if (!currentBranch || t.gitInfo?.branch === currentBranch) {
                branchMatchById.set(t.id, t);
              }
            }
          }

          if (branchMatchById.size > 1) {
            break;
          }

          const nextCursor = listRes?.nextCursor || null;
          if (!nextCursor || nextCursor === cursor) {
            break;
          }
          cursor = nextCursor;
        }

        const sameCwdMatches = Array.from(sameCwdById.values());
        if (sameCwdMatches.length === 0) {
          throw new Error(
            `No active Codex thread with exact name "${resumeSpec}" found in cwd "${worktreeDir}"`
          );
        }

        const matches = Array.from(branchMatchById.values());
        if (matches.length === 0) {
          const summary = sameCwdMatches
            .map((t) => `${t.id} (branch=${t.gitInfo?.branch ?? "unknown"})`)
            .join(", ");
          throw new Error(
            `Found Codex thread(s) named "${resumeSpec}" in "${worktreeDir}", but recorded branch did not match current branch "${currentBranch}": ${summary}. Pass explicit UUID to --resume if intentional.`
          );
        }
        if (matches.length > 1) {
          throw new Error(
            `Ambiguous --resume "${resumeSpec}": found ${matches.length} matching threads in "${worktreeDir}" (${matches.map((t) => t.id).join(", ")}). Pass explicit UUID to --resume.`
          );
        }
        resumeId = matches[0].id;
      }

      threadRes = await callRpc("thread/resume", {
        threadId: resumeId,
        cwd: worktreeDir,
        model: opts.model || undefined,
        approvalPolicy: accessCfg.approvalPolicy,
        sandbox: accessCfg.sandboxMode,
        config: opts.effort ? { model_reasoning_effort: opts.effort } : undefined,
        excludeTurns: true,
      });
    } else {
      threadRes = await callRpc("thread/start", {
        cwd: worktreeDir,
        model: opts.model || undefined,
        approvalPolicy: accessCfg.approvalPolicy,
        sandbox: accessCfg.sandboxMode,
        config: opts.effort ? { model_reasoning_effort: opts.effort } : undefined,
        ephemeral: false,
        threadSource: "user",
      });
    }

    primaryThreadId = threadRes?.thread?.id;
    if (!primaryThreadId) {
      throw new Error(`Failed to obtain thread.id from Codex app-server: ${JSON.stringify(threadRes)}`);
    }

    status.threadId = primaryThreadId;
    status.threadName = targetThreadName || threadRes?.thread?.name || null;
    status.effective = {
      cwd: threadRes.cwd ?? null,
      model: threadRes.model ?? null,
      reasoningEffort: threadRes.reasoningEffort ?? null,
      approvalPolicy: threadRes.approvalPolicy ?? null,
      sandbox: threadRes.sandbox ?? null,
      modelProvider: threadRes.modelProvider ?? null,
    };

    verifyEffectiveConfig(opts, accessCfg, worktreeDir, threadRes);
    effectiveConfigVerified = true;

    if (targetThreadName) {
      await callRpc("thread/name/set", {
        threadId: primaryThreadId,
        name: targetThreadName,
      });
      logLine("thread/name/set:initial", { threadId: primaryThreadId, name: targetThreadName });
    }

    const inputItems = [
      {
        type: "text",
        text: promptText,
        text_elements: [],
      },
      ...resolvedSkills.map((s) => ({
        type: "skill",
        name: s.name,
        path: s.path,
      })),
    ];

    turnStartPending = true;
    const turnRes = await callRpc("turn/start", {
      threadId: primaryThreadId,
      cwd: worktreeDir,
      model: opts.model || undefined,
      effort: opts.effort || undefined,
      approvalPolicy: accessCfg.approvalPolicy,
      sandboxPolicy: accessCfg.sandboxPolicy || threadRes.sandbox || undefined,
      input: inputItems,
    });

    const startedTurnId = turnRes?.turn?.id;
    if (!startedTurnId) {
      throw new Error(`Failed to obtain turn.id from turn/start response: ${JSON.stringify(turnRes)}`);
    }

    activatePrimaryTurn(startedTurnId);
    status.turnId = primaryTurnId;
    if (!turnCompleted) {
      status.state = "running";
      writeStatus("running");
    }

    console.log("CODEX_SESSION_STARTED");
    console.log(`RUN_ID=${runId}`);
    console.log(`THREAD_ID=${primaryThreadId}`);
    console.log(`THREAD_NAME=${status.threadName || ""}`);
    console.log(`TITLE_SOURCE=${titleSource}`);
    console.log(`TURN_ID=${primaryTurnId}`);
    console.log(`WORKTREE=${status.effective.cwd}`);
    console.log(`BRANCH=${currentBranch || ""}`);
    console.log(`MODEL=${status.effective.model}`);
    console.log(`EFFORT=${status.effective.reasoningEffort}`);
    console.log(`APPROVAL_POLICY=${JSON.stringify(status.effective.approvalPolicy)}`);
    console.log(`SANDBOX=${JSON.stringify(status.effective.sandbox)}`);
    console.log(`SKILLS=${resolvedSkills.map((s) => s.name).join(",")}`);
    console.log(`STATUS_FILE=${statusPath}`);
    console.log(`FINAL_MESSAGE_FILE=${finalMsgPath}`);
    console.log(`LOG_FILE=${logPath}`);

    const completedTurn = await turnDonePromise;

    let postTurnName = targetThreadName;
    let postTurnTitleSource = titleSource;
    if (!opts.name && !opts.resume && !opts.noAutoName && !childExited) {
      const latestAutoTitle = await fetchAntigravityDialogTitle();
      if (latestAutoTitle) {
        postTurnName = latestAutoTitle;
        postTurnTitleSource =
          titleSource === "none" ? "antigravity_dialog_post_turn" : "antigravity_dialog";
      }
    }

    if (postTurnName && !childExited) {
      try {
        await callRpc("thread/name/set", {
          threadId: primaryThreadId,
          name: postTurnName,
        });
        targetThreadName = postTurnName;
        titleSource = postTurnTitleSource;
        status.threadName = postTurnName;
        status.titleSource = postTurnTitleSource;
        logLine("thread/name/set:post_turn", { threadId: primaryThreadId, name: postTurnName });
      } catch (err) {
        logLine("thread/name/set:post_turn_warn", String(err));
      }
    }

    let persistedThread = null;
    if (!childExited) {
      try {
        const readRes = await callRpc("thread/read", {
          threadId: primaryThreadId,
          includeTurns: false,
        });
        persistedThread = readRes?.thread || null;
      } catch (err) {
        logLine("thread/read_warn", String(err));
      }
    }

    const turnStatus = completedTurn?.status || "completed";
    const finalText = selectBestFinalText(completedTurn, turnStatus === "completed");
    if (finalText) {
      writeFileAtomic(finalMsgPath, finalText + "\n");
      status.hasFinalMessage = true;
    } else {
      fs.rmSync(finalMsgPath, { force: true });
      status.hasFinalMessage = false;
    }

    status.state = turnStatus === "completed" ? "completed" : "failed";
    status.turnStatus = turnStatus;
    status.turnError = completedTurn?.error || null;
    status.durationMs = completedTurn?.durationMs ?? null;
    status.threadName = persistedThread?.name || status.threadName;
    status.completedAt = new Date().toISOString();
    writeStatus(`turn/${turnStatus}`);

    console.log("CODEX_TURN_COMPLETED");
    console.log(`RUN_ID=${runId}`);
    console.log(`TURN_STATUS=${turnStatus}`);
    if (status.durationMs !== null) console.log(`DURATION_MS=${status.durationMs}`);
    if (status.turnError) console.log(`TURN_ERROR=${JSON.stringify(status.turnError)}`);
    console.log(`HAS_FINAL_MESSAGE=${status.hasFinalMessage}`);
    console.log(`FINAL_MESSAGE_FILE=${finalMsgPath}`);

    shuttingDown = true;
    await cleanupResources();
    process.exit(turnStatus === "completed" ? 0 : 1);
  } catch (err) {
    shuttingDown = true;
    logLine("fatal", String(err?.stack || err));
    status.state = "failed";
    status.turnError = String(err?.message || err);
    status.completedAt = new Date().toISOString();
    try {
      writeStatus("failed");
    } catch {
      // ignore if outDir wasn't initialized yet
    }
    console.error(`CODEX_DRIVER_ERROR=${err?.message || err}`);
    await cleanupResources();
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`CODEX_DRIVER_ERROR=${err?.message || err}`);
  process.exit(1);
});
