// Publishes dist/ to the gh-pages branch. The branch only holds the build, so it is overwritten each time.
import { execFileSync } from "node:child_process"
import { rmSync } from "node:fs"

const git = (args, cwd) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim()
const remote = git(["remote", "get-url", "origin"])
const [name, email] = ["user.name", "user.email"].map((k) => git(["config", k]))
const sha = git(["rev-parse", "--short", "HEAD"])

rmSync("dist/.git", { recursive: true, force: true })
git(["init", "-q", "-b", "gh-pages"], "dist")
git(["add", "-A"], "dist")
git(["-c", `user.name=${name}`, "-c", `user.email=${email}`, "commit", "-q", "-m", `Deploy ${sha}`], "dist")
git(["push", "-q", "-f", remote, "gh-pages"], "dist")
rmSync("dist/.git", { recursive: true, force: true })
console.log(`Deployed: ${sha}`)
