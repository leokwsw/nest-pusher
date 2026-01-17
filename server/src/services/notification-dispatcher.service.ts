import { Injectable, Logger } from "@nestjs/common";
import { Platform, PushNotification, LogPushEntry } from "../models/push";
import { ApnsService } from "./platform/apns.service";
import { FcmService } from "./platform/fcm.service";
import { WebFcmService } from "./platform/webfcm.service";
import { WebPushService } from "./platform/webpush.service";
import { TestPushService } from "./platform/testpush.service";
import { PushLogService } from "./push-log.service";

@Injectable()
export class NotificationDispatcherService {
  private readonly logger = new Logger(NotificationDispatcherService.name);

  constructor(
    private readonly apnsService: ApnsService,
    private readonly fcmService: FcmService,
    private readonly webFcmService: WebFcmService,
    private readonly webPushService: WebPushService,
    private readonly testPushService: TestPushService,
    private readonly pushLogService: PushLogService
  ) {}

  async process(notification: PushNotification): Promise<LogPushEntry[]> {
    let logs: LogPushEntry[] = [];

    try {
      const service = this.getService(notification.platform);
      logs = await service.send(notification);
      await this.pushLogService.savePushLogs(notification, logs);
    } catch (error) {
      this.logger.error(
        `處理推播通知失敗: Platform=${notification.platform}`,
        error instanceof Error ? error.stack : undefined
      );
      logs = this.buildFailureLogs(notification, error);
      await this.pushLogService.savePushLogs(notification, logs);
    }

    return logs;
  }

  private getService(platform: Platform) {
    switch (platform) {
      case Platform.IOS:
        return this.apnsService;
      case Platform.Android:
        return this.fcmService;
      case Platform.WebFcm:
        return this.webFcmService;
      case Platform.WebPush:
        return this.webPushService;
      case Platform.TestPush:
        return this.testPushService;
      default:
        throw new Error(`不支援的平台: ${platform}`);
    }
  }

  private buildFailureLogs(
    notification: PushNotification,
    error: unknown
  ): LogPushEntry[] {
    const tokens = this.getTokens(notification);
    const errMessage = error instanceof Error ? error.message : "unknown error";
    const platform = this.platformToString(notification.platform);

    return tokens.map((token) => ({
      type: "failed-push",
      platform,
      token: this.maskToken(token),
      message: notification.message,
      error: errMessage
    }));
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

  private platformToString(platform: Platform): string {
    switch (platform) {
      case Platform.IOS:
        return "ios";
      case Platform.Android:
        return "android";
      case Platform.WebFcm:
        return "web";
      case Platform.WebPush:
        return "webpush";
      case Platform.TestPush:
        return "testpush";
      default:
        return "unknown";
    }
  }

  private maskToken(token: string): string {
    if (!token || token.length < 10) {
      return "*******";
    }
    return `${token.slice(0, 4)}...${token.slice(-4)}`;
  }
}
