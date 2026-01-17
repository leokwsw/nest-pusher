import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { randomUUID } from "crypto";
import { PushLogEntity } from "../entities/push-log.entity";
import { LogPushEntry, Platform, PushNotification } from "../models/push";

@Injectable()
export class PushLogService {
  private readonly logger = new Logger(PushLogService.name);
  private readonly workerId = process.env.HOSTNAME ?? "node";

  constructor(
    @InjectRepository(PushLogEntity)
    private readonly repo: Repository<PushLogEntity>
  ) {}

  async savePushLogs(
    notification: PushNotification,
    logs: LogPushEntry[]
  ): Promise<void> {
    const tokens = this.getTokens(notification);
    const now = Math.floor(Date.now() / 1000);

    const entries = tokens.map((token) => {
      const logEntry = logs.find((l) => this.matchPlatform(l, notification));
      const entity = new PushLogEntity();
      entity.id = randomUUID();
      entity.notif_id = notification.notif_id;
      entity.platform = notification.platform;
      entity.token = token;
      entity.message = notification.message;
      entity.title = notification.title;
      entity.status = logEntry?.type === "succeeded-push" ? 1 : 2;
      entity.error_code =
        logEntry?.type === "failed-push" ? "SEND_FAILED" : undefined;
      entity.error_message = logEntry?.error;
      entity.apns_id =
        notification.platform === Platform.IOS ? notification.apns_id : undefined;
      entity.fcm_message_id =
        notification.platform === Platform.Android ||
        notification.platform === Platform.WebFcm ||
        notification.platform === Platform.WebPush
          ? notification.apns_id
          : undefined;
      entity.created_at = now;
      entity.processed_at = now;
      entity.worker_id = this.workerId;
      entity.retry_count = notification.retry ?? 0;
      return entity;
    });

    await this.repo.save(entries);

    this.logger.log(
      `已記錄 ${entries.length} 筆推播結果: Platform=${notification.platform}, NotifId=${notification.notif_id ?? "N/A"}`
    );
  }

  private matchPlatform(
    log: LogPushEntry,
    notification: PushNotification
  ): boolean {
    return (
      (log.platform === "ios" && notification.platform === Platform.IOS) ||
      (log.platform === "android" && notification.platform === Platform.Android) ||
      (log.platform === "web" && notification.platform === Platform.WebFcm) ||
      (log.platform === "webpush" &&
        notification.platform === Platform.WebPush) ||
      (log.platform === "testpush" &&
        notification.platform === Platform.TestPush)
    );
  }

  private getTokens(notification: PushNotification): string[] {
    if (notification.platform === Platform.WebPush) {
      return notification.subscriptions?.map((s) => s.endpoint) ?? [];
    }

    if (notification.to) {
      return [notification.to];
    }

    return notification.tokens ?? [];
  }
}
