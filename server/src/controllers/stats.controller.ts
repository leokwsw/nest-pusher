import { Controller, Get } from "@nestjs/common";
import os from "os";
import { VERSION_INFO } from "../constants/version";
import { AppStatus, RuntimeStatus, SystemStats } from "../models/push";

@Controller()
export class StatsController {
  @Get("/api/stat/app")
  getAppStats(): AppStatus {
    return {
      version: VERSION_INFO.version,
      success_tasks: 0,
      failure_tasks: 0,
      submitted_tasks: 0,
      total_count: 0,
      ios: {
        push_success: 0,
        push_error: 0
      },
      android: {
        push_success: 0,
        push_error: 0
      }
    };
  }

  @Get("/api/stat/runtime")
  getRuntimeStats(): RuntimeStatus {
    const memory = process.memoryUsage();
    return {
      node_version: process.version,
      os: `${os.type()} ${os.release()}`,
      processor_count: os.cpus().length,
      working_set_mb: Math.round(memory.rss / (1024 * 1024)),
      heap_used_mb: Math.round(memory.heapUsed / (1024 * 1024)),
      heap_total_mb: Math.round(memory.heapTotal / (1024 * 1024)),
      uptime_seconds: Math.round(process.uptime())
    };
  }

  @Get("/sys/stats")
  getSystemStats(): SystemStats {
    const uptime = process.uptime();
    return {
      pid: process.pid,
      uptime: `${Math.floor(uptime)}s`,
      total_response_time: "0",
      average_response_time: "0",
      total_status_code_count: {}
    };
  }
}
