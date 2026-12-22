import { execFile, spawn } from "node:child_process";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import { promisify } from "node:util";

export type Status = "Signed in" | "Sign-in required" | "Azure CLI not found" | "Status unavailable";
const run = promisify(execFile);

const env = {
  ...process.env,
  PATH: ["/opt/homebrew/bin", "/usr/local/bin", join(homedir(), ".local", "bin"), process.env.PATH]
    .filter(Boolean)
    .join(delimiter),
};

export async function checkStatus(): Promise<Status> {
  try {
    await run("az", ["account", "get-access-token", "--output", "none", "--only-show-errors"], {
      env,
      timeout: 15_000,
    });
    return "Signed in";
  } catch (error) {
    const failure = error as { code?: string | number; stderr?: string };
    if (failure.code === "ENOENT") return "Azure CLI not found";
    if (/az login|interaction_required|login_required/i.test(failure.stderr ?? "")) return "Sign-in required";
    return "Status unavailable";
  }
}

export async function signIn(signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  await new Promise<void>((resolve, reject) => {
    const child = spawn("az", ["login", "--allow-no-subscriptions", "--output", "none"], {
      // Homebrew's az launcher starts Python as a child. Use a separate
      // process group so cancellation also stops the browser callback server.
      detached: true,
      stdio: "ignore",
      env: { ...env, AZURE_CORE_LOGIN_EXPERIENCE_V2: "off" },
    });

    function stop() {
      if (child.pid === undefined) return;
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ESRCH") reject(error);
      }
    }

    const timeout = setTimeout(stop, 300_000);
    signal.addEventListener("abort", stop, { once: true });
    child.once("error", reject);
    child.once("close", (code) => {
      clearTimeout(timeout);
      signal.removeEventListener("abort", stop);
      if (code === 0) resolve();
      else reject(new Error("Azure CLI sign-in did not complete"));
    });
  });
}
