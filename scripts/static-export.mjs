import { execFileSync } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, renameSync, rmSync, readdirSync } from "node:fs"
import { join } from "node:path"

const repoRoot = process.cwd()
const mergedDir = join(repoRoot, ".static-export-out")
const outDir = join(repoRoot, "out")

// Translated locales; must match SUPPORTED_LANGUAGES minus "en" (lib/types.ts).
// STATIC_LOCALES (comma-separated) overrides the list, e.g. STATIC_LOCALES="" for en only.
const STATIC_LOCALE_DEFAULTS = "de-DE,es-ES,fr-FR,it-IT,pt-BR,ar-SA,zh-CN,ja-JP,ko-KR"

function resolveBaseUrl() {
  const explicit = process.env.NEXT_PUBLIC_BASE_URL?.trim() || "https://siamaksalman.me"
  process.env.NEXT_PUBLIC_BASE_URL = explicit.replace(/\/$/, "")
  return process.env.NEXT_PUBLIC_BASE_URL
}

function subPathFromUrl(url) {
  try {
    const pathname = new URL(url).pathname
      .replace(/^\/(.*)$/, "$1")
      .replace(/\/$/, "")
    return pathname || ""
  } catch {
    return ""
  }
}

async function buildOnce(locale) {
  // .next is intentionally NOT wiped between attempts or locales: Next's agentic-upgrade
  // nudge parks a one-shot retry receipt in .next/cache/next-agentic-upgrade-retries;
  // deleting .next would erase it and every re-invocation would halt again. Shared .next
  // is safe — next build rebuilds it from scratch and ./out is replaced per build.
  console.log(`\n=== static-export: building locale "${locale}" ...`)
  const attempt = () =>
    execFileSync(process.execPath, [join(repoRoot, "node_modules/next/dist/bin/next"), "build", "--webpack"], {
      cwd: repoRoot,
      // Capture the child's stderr (nudge text) while echoing it for the build log.
      stdio: ["inherit", "inherit", "pipe"],
      env: { ...process.env, STATIC_EXPORT: "1", STATIC_LOCALE: locale },
    })

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const isNudge = (text) => /SecurityFatalError|UpgradeNudgeError/.test(text) || /known security vulnerability/.test(text)
  const isTransient = (text) =>
    /UND_ERR_CONNECT_TIMEOUT|ConnectTimeoutError|fetch failed|ECONNRESET|ETIMEDOUT/.test(text)

  // Nudge: one retry per occurrence (Next's receipt allows one continuation within TTL;
  // whether the next build gets nudged again depends on its advisory check succeeding).
  // Transient network: retry up to twice with backoff.
  let nudgeRetries = 2
  let transientRetries = 2
  for (;;) {
    try {
      attempt()
      break
    } catch (error) {
      const stderr = String(error?.stderr ?? "")
      if (stderr) process.stderr.write(stderr)
      if (isNudge(stderr) && nudgeRetries-- > 0) {
        console.log(`static-export: upgrade nudge halted the build; retrying to continue`)
        continue
      }
      if (isTransient(stderr) && transientRetries-- > 0) {
        console.log(`static-export: transient network error; retrying in 5s`)
        await sleep(5000)
        continue
      }
      throw error
    }
  }

  if (!existsSync(outDir)) {
    throw new Error(`next build did not produce ./out for locale ${locale}`)
  }
  return outDir
}

function mergeRoot() {
  // The root (English) build defines the whole site (/, /posts, /projects, sitemap,
  // feed, _next assets); locale builds only add /<locale>/ subtrees on top.
  execFileSync("cp", ["-R", `${outDir}/.`, `${mergedDir}/`])
  console.log("static-export: merged root (English) build")
}

function mergeLocale(locale) {
  const subPath = subPathFromUrl(process.env.NEXT_PUBLIC_BASE_URL)
  const source = join(outDir, locale)
  const dest = join(mergedDir, locale)
  if (!existsSync(source)) {
    console.warn(`static-export: locale ${locale} produced no ${join(subPath, locale)} subtree; skipping`)
    return
  }
  mkdirSync(join(dest, ".."), { recursive: true })
  execFileSync("cp", ["-R", `${source}/.`, `${dest}/`])
  console.log(`static-export: merged ${locale} -> ${join(subPath, locale)}`)
}

async function main() {
  const baseUrl = resolveBaseUrl()
  const subPath = subPathFromUrl(baseUrl)
  console.log(`static-export: base URL = ${baseUrl}${subPath ? ` (subpath ${subPath})` : ""}`)
  const locales = (process.env.STATIC_LOCALES?.trim() ?? STATIC_LOCALE_DEFAULTS)
    .split(",")
    .map((l) => l.trim())
    .filter(Boolean)

  rmSync(mergedDir, { recursive: true, force: true })
  mkdirSync(mergedDir, { recursive: true })
  await buildOnce("en")
  mergeRoot()
  for (const locale of locales) {
    await buildOnce(locale)
    mergeLocale(locale)
  }

  finalizeExport(subPath)
  console.log(`\nstatic-export: done — ./out ready for GitHub Pages (${baseUrl})`)
}

function finalizeExport(subPath) {
  // Static hosts infer MIME types from extensions. Next also creates chunk
  // directories with these names, so only copy regular image files.
  for (const entry of readdirSync(mergedDir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !["opengraph-image", "twitter-image"].includes(entry.name)) continue
    const file = join(entry.parentPath, entry.name)
    copyFileSync(file, file + ".png")
  }

  // Project-pages deployments (URL prefix /<repo>/) need the artifact nested under the
  // subpath: Pages serves /<repo>/X from <repo>/X. Custom-domain / user-site deploys have
  // no subpath and keep the artifact at the root of out/. main() already computed subPath.
  if (subPath) {
    const nested = join(mergedDir, subPath)
    mkdirSync(nested, { recursive: true })
    for (const entry of readdirSync(mergedDir, { withFileTypes: true })) {
      if (entry.name === subPath) continue
      const target = join(nested, entry.name)
      if (existsSync(target)) rmSync(target, { recursive: true, force: true })
      renameSync(join(mergedDir, entry.name), target)
    }
  }
  rmSync(outDir, { recursive: true, force: true })
  renameSync(mergedDir, outDir)
}

// All locale builds share Next's out/ directory. Acquire the lock before
// touching either output tree, including between individual Next builds.
const lock = join(repoRoot, ".static-export.lock")
try {
  mkdirSync(lock)
} catch (error) {
  if (error.code !== "EEXIST") throw error
  throw new Error("Export already running. If a previous build crashed, remove .static-export.lock after checking no build is active.")
}

try {
  await main()
} finally {
  rmSync(lock, { recursive: true })
}
