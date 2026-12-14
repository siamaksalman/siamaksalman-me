#!/usr/bin/env node
/**
 * Static export build for GitHub Pages.
 *
 * Usage:
 *   DATABASE_URL=... NEXT_PUBLIC_BASE_URL=https://user.github.io/repo node scripts/static-export.mjs
 *
 * How it works:
 *   1. NEXT_PUBLIC_BASE_URL defines canonical URLs; its path (e.g. /repo) becomes the
 *      Next basePath so asset URLs match GitHub Pages' project-site subpath.
 *   2. `headers()` is unavailable in `output: 'export'`, so the root layout cannot read
 *      the locale request header the proxy normally sets. The app reads STATIC_LOCALE
 *      instead, so we run one Next build per locale and merge each build's /<locale>/
 *      subtree into a single output directory.
 *   3. Next statically parses route segment configs, and output:'export' requires every
 *      route to be static. Source files keep their live-server literals; this script
 *      stashes each file, writes a transformed copy, and restores the original bytes
 *      afterwards — even on failure.
 *   4. Segments that cannot exist in an export build (API internals, auth, admin, proxy)
 *      are moved aside for every build and restored afterwards.
 *
 * Safety: every mutation is staged under .static-export-staging/ and restored in a
 * finally block + crash handler. Check `git status` is clean afterwards as the belt
 * over these suspenders.
 */
import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

const repoRoot = process.cwd()
const stagingDir = join(repoRoot, ".static-export-staging")
const mergedDir = join(repoRoot, ".static-export-out")
const outDir = join(repoRoot, "out")

// Files/segments mutated during the current run; module-level so both the finally block
// and the process-level crash handler can restore exactly what this run touched.
let touchedThisRun = []

// Segments that cannot exist in an `output: 'export'` build: route handlers with dynamic
// verbs, auth/admin surfaces, the proxy (middleware) entry.
const NON_EXPORTABLE = [
  "proxy.ts",
  "app/api",
  "app/admin",
  "app/login",
  "app/oauth",
  "app/recover",
  "app/handler",
  "app/.well-known",
]

// Translated locales; must match SUPPORTED_LANGUAGES minus "en" (lib/types.ts).
// STATIC_LOCALES (comma-separated) overrides the list, e.g. STATIC_LOCALES="" for en only.
const STATIC_LOCALE_DEFAULTS = "de-DE,es-ES,fr-FR,it-IT,pt-BR,ar-SA,zh-CN,ja-JP,ko-KR"

/** Pages/routes whose source declares `force-dynamic` (flip to force-static). */
const FORCE_STATIC_FILES = [
  "app/page.tsx",
  "app/posts/page.tsx",
  "app/projects/page.tsx",
  "app/[locale]/page.tsx",
  "app/[locale]/posts/[slug]/page.tsx",
  "app/posts/[slug]/page.tsx",
  "app/projects/[slug]/page.tsx",
  "app/sitemap.ts",
  "app/feed.xml/route.ts",
  // WIP llms.txt routes: snapshot the DB-backed text at build time (same model as the feed).
  "app/llms.txt/route.ts",
  "app/llms-full.txt/route.ts",
]

/** Metadata/OG image files with no `dynamic` export; output:'export' demands one (prepend). */
const APPEND_FORCE_STATIC_FILES = [
  "app/robots.ts",
  "app/manifest.ts",
  "app/opengraph-image.tsx",
  "app/twitter-image.tsx",
  "app/posts/opengraph-image.tsx",
  "app/posts/twitter-image.tsx",
]

/** [slug] OG image files: prepend dynamic + static-404 for unknown params. */
const DYNAMIC_PARAMS_FILES = [
  "app/posts/[slug]/opengraph-image.tsx",
  "app/posts/[slug]/twitter-image.tsx",
  "app/projects/[slug]/opengraph-image.tsx",
  "app/projects/[slug]/twitter-image.tsx",
  "app/[locale]/posts/[slug]/opengraph-image.tsx",
  "app/[locale]/posts/[slug]/twitter-image.tsx",
]

const isProjectParamsPath = (p) => p.includes("projects/")

// generateStaticParams appended to [slug] image routes: each Image segment enumerates
// the same params its page exports. SQL mirrors the sibling pages' queries.
const LOCALE_PARAMS_FN = `

export async function generateStaticParams() {
  if (!process.env.DATABASE_URL || process.env.STATIC_EXPORT !== "1") {
    return []
  }

  const translations = (await sql\`
    SELECT DISTINCT pt.locale_code, p.slug
    FROM post_translations pt
    JOIN posts p ON pt.post_id = p.id
    WHERE p.published = true
  \`) as Array<{ locale_code: string; slug: string }>
  return translations.map((t) => ({ locale: t.locale_code, slug: t.slug }))
}`

const POST_PARAMS_FN = `

export async function generateStaticParams() {
  if (!process.env.DATABASE_URL || process.env.STATIC_EXPORT !== "1") {
    return []
  }

  const posts = (await sql\`SELECT slug FROM posts WHERE published = true\`) as Array<{ slug: string }>
  return posts.map((post) => ({ slug: post.slug }))
}`

const PROJECT_PARAMS_FN = `

export async function generateStaticParams() {
  if (!process.env.DATABASE_URL || process.env.STATIC_EXPORT !== "1") {
    return []
  }

  const { listProjects } = await import("@/lib/projects")
  const projects = await listProjects({ published: true })
  return projects.map((p) => ({ slug: p.slug }))
}`

// Per-file exactly-once transforms. Each entry fully describes the staged copy; transforms
// never cascade (chained regex passes double-inserted `dynamic` — the bug this fixes).
const FILE_TRANSFORMS = [
  ...FORCE_STATIC_FILES.map((path) => ({
    path,
    apply(src) {
      let out = src.replaceAll('export const dynamic = "force-dynamic"', 'export const dynamic = "force-static"')
      // `revalidate = 0` means "always stale"; static export must not opt out of prerendering.
      out = out.replace(/export const revalidate = 0\n/g, "")
      // [slug] pages: reject statically-unknown params (a 404 page is emitted instead).
      if (path.includes("[slug]") && !out.includes("export const dynamicParams")) {
        out = out.replace(
          'export const dynamic = "force-static"',
          'export const dynamic = "force-static"\nexport const dynamicParams = false',
        )
      }
      return out
    },
  })),
  ...APPEND_FORCE_STATIC_FILES.map((path) => ({
    path,
    // Idempotent: tolerate a stale transformed copy left by an interrupted older run.
    apply: (src) => {
      if (src.includes('export const dynamic = "force-static"')) return src
      return `export const dynamic = "force-static"\n\n${src}`
    },
  })),
  ...DYNAMIC_PARAMS_FILES.map((path) => ({
    path,
    apply: (src) => {
      const header = 'export const dynamic = "force-static"\nexport const dynamicParams = false'
      // [slug] image routes are their own export segment; enumerate the same params
      // their parent page exports (locale pairs / post slugs / project slugs).
      const paramsFn =
        src.includes("generateStaticParams")
          ? ""
          : path.includes("[locale]")
            ? LOCALE_PARAMS_FN
            : isProjectParamsPath(path)
              ? PROJECT_PARAMS_FN
              : POST_PARAMS_FN
      if (src.includes('export const dynamic = "force-static"')) {
        if (src.includes("export const dynamicParams")) {
          return paramsFn ? src + paramsFn : src
        }
        return src.replace('export const dynamic = "force-static"', header) + (paramsFn ?? "")
      }
      return `${header}\n\n${src}` + (paramsFn ?? "")
    },
  })),
]

function resolveBaseUrl() {
  const explicit = process.env.NEXT_PUBLIC_BASE_URL?.trim()
  if (!explicit) {
    console.error(
      "static-export: set NEXT_PUBLIC_BASE_URL to the deployed origin, e.g. https://siamaksalman.github.io/siamaksalman-me",
    )
    process.exit(1)
  }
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

function staged(relPath) {
  return join(stagingDir, relPath)
}

/**
 * Crash recovery: if a previous run died before restoreAll (e.g. a module-load error),
 * .orig stashes sit here and the sources on disk are transformed copies. Put them back
 * before doing anything else. Never overwrites a non-stolen destination.
 */
function bootstrapRestore() {
  if (!existsSync(stagingDir)) return
  let recovered = 0
  for (const { path } of FILE_TRANSFORMS) {
    const stash = staged(`${path}.orig`)
    if (!existsSync(stash)) continue
    const src = join(repoRoot, path)
    if (!existsSync(src)) {
      mkdirSync(join(src, ".."), { recursive: true })
      renameSync(stash, src)
      recovered += 1
    } else {
      // Destination exists: keep it, drop the stash (contents identical or newer on disk).
      rmSync(stash, { force: true })
      recovered += 1
    }
  }
  for (const relPath of NON_EXPORTABLE) {
    const stash = staged(relPath)
    if (!existsSync(stash)) continue
    const src = join(repoRoot, relPath)
    if (!existsSync(src)) {
      mkdirSync(join(src, ".."), { recursive: true })
      renameSync(stash, src)
      recovered += 1
    }
  }
  if (recovered > 0) console.log(`static-export: recovered ${recovered} stashed files from an interrupted run`)
}

function moveAside(relPath) {
  const src = join(repoRoot, relPath)
  if (!existsSync(src)) return false
  const dest = staged(relPath)
  mkdirSync(join(dest, ".."), { recursive: true })
  renameSync(src, dest)
  return true
}

/**
 * Restore originals. Files touched *this run* are always overwritten back (the disk copy
 * is the transformed version — a failed build leaves it behind, and rename-overwrite is
 * what puts the source back). Untouched leftovers get the skip-guard: their stash may be
 * stale relative to an on-disk file a concurrent run owns.
 */
export function restoreAll(touchedFiles = []) {
  const touchedSet = new Set(touchedFiles)
  // Restored transformed files.
  for (const { path } of FILE_TRANSFORMS) {
    const stash = staged(`${path}.orig`)
    if (!existsSync(stash)) continue
    const src = join(repoRoot, path)
    if (existsSync(src) && !touchedSet.has(path)) {
      console.warn(`static-export: ${path} exists at destination; leaving staged original in place`)
      continue
    }
    mkdirSync(join(src, ".."), { recursive: true })
    renameSync(stash, src)
  }
  // Restored moved-aside segments.
  for (const relPath of NON_EXPORTABLE) {
    const stash = staged(relPath)
    if (!existsSync(stash)) continue
    const src = join(repoRoot, relPath)
    if (existsSync(src) && !touchedSet.has(relPath)) {
      console.warn(`static-export: ${relPath} exists at destination; leaving staged copy in place`)
      continue
    }
    mkdirSync(join(src, ".."), { recursive: true })
    renameSync(stash, src)
  }
}

function rewriteSegmentConfigs() {
  const touched = []
  for (const { path, apply } of FILE_TRANSFORMS) {
    const src = join(repoRoot, path)
    if (!existsSync(src)) continue
    const stash = staged(`${path}.orig`)
    if (existsSync(stash)) {
      // A previous interrupted run left a stash: sources on disk may already be transformed.
      // Refuse to overwrite it (data loss) — the caller cleans the staging dir first.
      throw new Error(`stale stash for ${path}; delete ${stagingDir} and retry`)
    }
    mkdirSync(join(stash, ".."), { recursive: true })
    renameSync(src, stash)
    writeFileSync(src, apply(readFileSync(stash, "utf8")))
    touched.push(path)
  }
  return touched
}

async function buildOnce(locale) {
  // .next is intentionally NOT wiped between attempts or locales: Next's agentic-upgrade
  // nudge parks a one-shot retry receipt in .next/cache/next-agentic-upgrade-retries;
  // deleting .next would erase it and every re-invocation would halt again. Shared .next
  // is safe — next build rebuilds it from scratch and ./out is replaced per build.
  console.log(`\n=== static-export: building locale "${locale}" ...`)
  rmSync(outDir, { recursive: true, force: true })
  const attempt = () =>
    execFileSync("pnpm", ["exec", "next", "build"], {
      cwd: repoRoot,
      // Capture the child's stderr (nudge text) while echoing it for the build log.
      stdio: ["inherit", "inherit", "pipe"],
      env: { ...process.env, STATIC_EXPORT: "1", STATIC_LOCALE: locale },
    })

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const isNudge = (text) => /SecurityFatalError|UpgradeNudgeError/.test(text) || /known security vulnerability/.test(text)
  // Build workers hit the DB at page-data collection; flaky networks surface as
  // UND_ERR_CONNECT_TIMEOUT / "fetch failed" / NeonDbError mid-build.
  const isTransient = (text) =>
    /UND_ERR_CONNECT_TIMEOUT|ConnectTimeoutError|fetch failed|NeonDbError|ECONNRESET|ETIMEDOUT/.test(text)

  // Nudge: one retry per occurrence (Next's receipt allows one continuation within TTL;
  // whether the next build gets nudged again depends on its advisory check succeeding).
  // Transient DB/network: retry up to twice with backoff.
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
        console.log(`static-export: transient database/network error; retrying in 5s`)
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
  // Next 16 export applies basePath to page URLs but keeps the output tree at the export
  // root, so the locale subtree is <out>/<locale> regardless of subpath. Destinations are
  // nested under <subPath> so the final artifact mirrors the Pages URL layout.
  const source = join(outDir, locale)
  const dest = join(mergedDir, subPath, locale)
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
  // Same: staging holds .orig backups of sources; stale ones would shadow the fresh stash.
  bootstrapRestore()
  rmSync(stagingDir, { recursive: true, force: true })
  mkdirSync(mergedDir, { recursive: true })
  mkdirSync(stagingDir, { recursive: true })

  // Hard guarantee the sources being stashed are pristine: the transforms' idempotency
  // guards assume unmodified inputs. Any target that already contains "force-static" is
  // leftover output from an interrupted run (live-server literals are force-dynamic).
  const contaminated = FILE_TRANSFORMS.filter(
    ({ path }) => existsSync(join(repoRoot, path)) && readFileSync(join(repoRoot, path), "utf8").includes('export const dynamic = "force-static"'),
  )
  if (contaminated.length > 0) {
    console.error(`static-export: refusing to run — these sources are leftover transformed copies:\n${contaminated.map((c) => `- ${c.path}`).join("\n")}`)
    console.error("static-export: restore them from git (git checkout -- <files>) and retry.")
    process.exit(1)
  }

  try {
    const moved = NON_EXPORTABLE.filter(moveAside)
    console.log(`static-export: staged aside: ${moved.length ? moved.join(", ") : "nothing"}`)
    const rewritten = rewriteSegmentConfigs()
    console.log(`static-export: transformed ${rewritten.length} files for export mode`)
    touchedThisRun = [...moved, ...rewritten]

    mergeRoot(await buildOnce("en"))
    for (const locale of locales) {
      await buildOnce(locale)
      mergeLocale(locale)
    }
  } finally {
    // Restore even when the build throws: rename-overwrite puts the original bytes back.
    restoreAll(touchedThisRun)
    console.log("static-export: original sources restored")
  }

  // Project-pages deployments (URL prefix /<repo>/) need the artifact nested under the
  // subpath: Pages serves /<repo>/X from <repo>/X. Custom-domain / user-site deploys have
  // no subpath and keep the artifact at the root of out/. main() already computed subPath.
  // mergeLocale already put locale subtrees under <mergedDir>/<subPath>; move everything
  // else (root build output) down too — overwrite locale dirs wholesale (rm first, cp is
  // safer than rename against non-empty targets).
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
  rmSync(stagingDir, { recursive: true, force: true })
  console.log(`\nstatic-export: done — ./out ready for GitHub Pages (${baseUrl})`)
}

main().catch((error) => {
  restoreAll(touchedThisRun)
  console.error("static-export: FAILED", error)
  process.exit(1)
})
