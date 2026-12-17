import { spawn } from "node:child_process";

export function runPythonModule<TResponse>(
  moduleName: string,
  payload: unknown,
  timeoutMs = 10000
): Promise<TResponse> {
  return new Promise((resolve, reject) => {
    const child = spawn("python", ["-m", moduleName], {
      cwd: process.cwd(),
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });

    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Python module '${moduleName}' timed out.`));
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf-8");
    });

    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf-8");
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(
          new Error(
            stderr.trim() ||
              `Python module '${moduleName}' exited with code ${code}.`
          )
        );
        return;
      }
      try {
        resolve(JSON.parse(stdout) as TResponse);
      } catch {
        reject(new Error(`Python module '${moduleName}' returned invalid JSON.`));
      }
    });

    child.stdin.write(JSON.stringify(payload));
    child.stdin.end();
  });
}
