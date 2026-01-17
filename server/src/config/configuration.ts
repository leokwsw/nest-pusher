import * as fs from "fs";
import * as path from "path";

export function loadConfiguration(): Record<string, unknown> {
  const filePath = path.resolve(process.cwd(), "appsettings.json");
  if (!fs.existsSync(filePath)) {
    return {};
  }

  try {
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}
