import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import admin from "firebase-admin";
import fs from "fs";
import path from "path";
import { LogPushEntry, PushNotification } from "../../models/push";

@Injectable()
export class WebFcmService {
  private readonly logger = new Logger(WebFcmService.name);
  private enabled = false;
  private initialized = false;

  constructor(private readonly config: ConfigService) {
    this.enabled = Boolean(this.config.get("WebFcm.Enabled"));
    if (!this.enabled) {
      this.logger.log("Web FCM 推播未啟用");
      return;
    }

    const keyPath = String(this.config.get("WebFcm.KeyPath") ?? "");
    if (!keyPath) {
      this.logger.warn("Web FCM KeyPath 未設定");
      return;
    }

    const resolvedPath = path.isAbsolute(keyPath)
      ? keyPath
      : path.resolve(process.cwd(), keyPath);

    if (!fs.existsSync(resolvedPath)) {
      this.logger.warn(`Web FCM 憑證檔案不存在: ${resolvedPath}`);
      return;
    }

    try {
      if (admin.apps.length === 0) {
        const serviceAccount = JSON.parse(fs.readFileSync(resolvedPath, "utf8"));
        const credential = admin.credential.cert(serviceAccount);
        admin.initializeApp({ credential });
        this.logger.log(`Web FCM 已初始化: KeyPath=${resolvedPath}`);
      }
      this.initialized = true;
    } catch (error) {
      this.logger.error("Web FCM 初始化失敗", error as Error);
    }
  }

  async send(notification: PushNotification): Promise<LogPushEntry[]> {
    const logs: LogPushEntry[] = [];
    const tokens = this.getTokens(notification);

    if (!this.enabled) {
      return tokens.map((token) => ({
        type: "failed-push",
        platform: "web",
        token: this.maskToken(token),
        message: notification.message,
        error: "Web FCM 推播未啟用"
      }));
    }

    if (!this.initialized) {
      return tokens.map((token) => ({
        type: "failed-push",
        platform: "web",
        token: this.maskToken(token),
        message: notification.message,
        error: "Web FCM 尚未初始化"
      }));
    }

    const batchSize = 500;
    const batches = Math.ceil(tokens.length / batchSize);

    for (let b = 0; b < batches; b += 1) {
      const batchTokens = tokens.slice(b * batchSize, (b + 1) * batchSize);
      const message: admin.messaging.MulticastMessage = {
        tokens: batchTokens,
        notification: this.buildNotification(notification),
        webpush: this.buildWebpushConfig(notification),
        data: this.buildData(notification)
      };

      try {
        const response = await admin.messaging().sendEachForMulticast(message);
        response.responses.forEach((result, index) => {
          const token = batchTokens[index];
          if (result.success) {
            logs.push({
              type: "succeeded-push",
              platform: "web",
              token: this.maskToken(token),
              message: notification.message
            });
          } else {
            logs.push({
              type: "failed-push",
              platform: "web",
              token: this.maskToken(token),
              message: notification.message,
              error: result.error?.message ?? "Web FCM 發送失敗"
            });
          }
        });
      } catch (error) {
        const errMessage = error instanceof Error ? error.message : "Web FCM 發送失敗";
        batchTokens.forEach((token) => {
          logs.push({
            type: "failed-push",
            platform: "web",
            token: this.maskToken(token),
            message: notification.message,
            error: errMessage
          });
        });
      }
    }

    return logs;
  }

  private buildNotification(notification: PushNotification) {
    if (notification.notification) {
      return {
        title: notification.notification.title ?? notification.title,
        body: notification.notification.body ?? notification.message,
        imageUrl: notification.notification.image ?? notification.image
      };
    }

    if (notification.title || notification.message) {
      return {
        title: notification.title,
        body: notification.message
      };
    }

    return undefined;
  }

  private buildWebpushConfig(notification: PushNotification) {
    const config: admin.messaging.WebpushConfig = {};
    const webPush = notification.web_push;

    if (webPush?.link) {
      config.fcmOptions = { link: webPush.link };
    }

    if (webPush?.icon || webPush?.badge) {
      config.notification = {
        icon: webPush.icon,
        badge: webPush.badge
      };
    }

    return Object.keys(config).length > 0 ? config : undefined;
  }

  private buildData(notification: PushNotification) {
    if (!notification.data) {
      return undefined;
    }
    const data: Record<string, string> = {};
    Object.entries(notification.data).forEach(([key, value]) => {
      data[key] = value === undefined || value === null ? "" : String(value);
    });
    return data;
  }

  private getTokens(notification: PushNotification): string[] {
    if (notification.to) {
      return [notification.to];
    }
    return notification.tokens ?? [];
  }

  private maskToken(token: string): string {
    if (!token || token.length < 10) {
      return "*******";
    }
    return `${token.slice(0, 4)}...${token.slice(-4)}`;
  }
}
