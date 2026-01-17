import { Controller, Get } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { VERSION_INFO } from "../constants/version";

@Controller()
export class ConfigController {
  constructor(private readonly config: ConfigService) {}

  @Get("/api/config")
  getConfig() {
    return {
      core: {
        port: Number(this.config.get("Core.Port")) || 8088
      },
      ios: {
        enabled: Boolean(this.config.get("Ios.Enabled")),
        keyPath: String(
          this.config.get("Ios.KeyPath") ??
            this.config.get("Ios.P12.KeyPath") ??
            this.config.get("Ios.P8.KeyPath") ??
            ""
        ),
        production: Boolean(this.config.get("Ios.Production"))
      },
      android: {
        enabled: Boolean(this.config.get("Android.Enabled")),
        keyPath: String(this.config.get("Android.KeyPath") ?? "")
      },
      queue: {
        channel: {
          capacity: Number(this.config.get("Queue.Channel.Capacity")) || 1000,
          fullMode: String(this.config.get("Queue.Channel.FullMode") ?? "Wait")
        }
      }
    };
  }

  @Get("/version")
  getVersion() {
    return {
      source: VERSION_INFO.source,
      version: VERSION_INFO.version
    };
  }
}
