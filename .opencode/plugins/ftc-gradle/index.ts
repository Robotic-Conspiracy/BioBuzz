import { Plugin } from "@opencode/plugin"
import { spawn } from "node:child_process"
import { existsSync } from "node:fs"
import { delimiter, join } from "node:path"

const MAX_OUTPUT = 12000
const TIMEOUT_MS = 20 * 60 * 1000
const TASK_PATTERN = /^[A-Za-z0-9_:.-]+$/
const ARG_PATTERN = /^-{0,2}[A-Za-z0-9_:.,=\/-]+$/

function findJavaHome(): string | undefined {
  const home = process.env.HOME ?? process.env.USERPROFILE ?? ""
  const localAppData = process.env.LOCALAPPDATA ?? ""
  const candidates = [
    process.env.JAVA_HOME ?? "",
    "C:\\Program Files\\Android\\Android Studio\\jbr",
    "C:\\Program Files\\Android\\Android Studio\\jre",
    localAppData ? join(localAppData, "Programs", "Android Studio", "jbr") : "",
    "/Applications/Android Studio.app/Contents/jbr/Contents/Home",
    home ? join(home, "Applications", "Android Studio.app", "Contents", "jbr", "Contents", "Home") : "",
    "/opt/android-studio/jbr",
    "/usr/lib/jvm/default-java",
  ].filter(Boolean)

  for (const dir of candidates) {
    const java = process.platform === "win32" ? join(dir, "bin", "java.exe") : join(dir, "bin", "java")
    if (existsSync(java)) return dir
  }
  return undefined
}

function runGradle(cwd: string, task: string, args: string[], signal: AbortSignal) {
  const javaHome = findJavaHome()
  const wrapper = process.platform === "win32" ? "gradlew.bat" : "./gradlew"
  const env: NodeJS.ProcessEnv = { ...process.env }
  if (javaHome) {
    env.JAVA_HOME = javaHome
    env.PATH = `${join(javaHome, "bin")}${delimiter}${env.PATH ?? ""}`
  }

  return new Promise<{ code: number | null; output: string; timedOut: boolean }>((resolve) => {
    const child = spawn([wrapper, task, "--console=plain", ...args].join(" "), {
      cwd,
      env,
      shell: true,
      windowsHide: true,
    })
    let output = ""
    let timedOut = false

    const append = (chunk: Buffer) => {
      output += chunk.toString()
      if (output.length > MAX_OUTPUT * 4) output = output.slice(-MAX_OUTPUT * 2)
    }
    child.stdout?.on("data", append)
    child.stderr?.on("data", append)

    const timer = setTimeout(() => {
      timedOut = true
      child.kill("SIGKILL")
    }, TIMEOUT_MS)
    const onAbort = () => child.kill("SIGKILL")
    signal.addEventListener("abort", onAbort, { once: true })

    const finish = (code: number | null, extra = "") => {
      clearTimeout(timer)
      signal.removeEventListener("abort", onAbort)
      resolve({ code, output: output + extra, timedOut })
    }
    child.on("error", (error) => finish(null, `\nspawn error: ${error.message}`))
    child.on("close", (code) => finish(code))
  })
}

export default Plugin.define({
  id: "ftc-gradle",
  async setup(ctx) {
    await ctx.tool.transform((editor) => {
      editor.add({
        name: "gradle",
        description:
          "Run a Gradle task in this FTC robot project. JAVA_HOME is set automatically to the Android Studio JDK. " +
          "Use ':TeamCode:compileDebugJavaWithJavac' to compile, ':TeamCode:testDebugUnitTest' for unit tests, " +
          "':TeamCode:assembleDebug' to build the APK.",
        input: {
          type: "object",
          properties: {
            task: { type: "string", description: "Gradle task, e.g. ':TeamCode:testDebugUnitTest'." },
            args: {
              type: "array",
              items: { type: "string" },
              description: "Extra Gradle arguments, e.g. ['--stacktrace'] or ['--tests=org.firstinspires.ftc.teamcode.MecanumDriveMathTest'].",
            },
          },
          required: ["task"],
          additionalProperties: false,
        },
        options: { codemode: true },
        execute: async (input, context) => {
          const { task, args } = input as { task?: string; args?: string[] }
          if (!task || !TASK_PATTERN.test(task)) {
            return { content: `ERROR: bad Gradle task name: ${JSON.stringify(task)}` }
          }
          const extra = args ?? []
          if (!Array.isArray(extra) || extra.some((arg) => typeof arg !== "string" || !ARG_PATTERN.test(arg))) {
            return { content: "ERROR: args must be plain Gradle flags or values." }
          }
          if (!findJavaHome()) {
            return { content: "ERROR: no JDK found. Install Android Studio or set JAVA_HOME." }
          }

          await context.progress({ status: `gradle ${task}` })
          const result = await runGradle(ctx.location.directory, task, extra, context.signal)
          const tail = result.output.length > MAX_OUTPUT ? `...\n${result.output.slice(-MAX_OUTPUT)}` : result.output
          const status = result.timedOut
            ? "TIMEOUT"
            : result.code === 0
              ? "SUCCESS"
              : `FAILED (exit ${result.code})`
          return { content: `$ gradlew ${task}\n${status}\n\n${tail.trim()}` }
        },
      })
    })
  },
})
