import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import admin from "firebase-admin";
import fs from "fs";
import path from "path";
import { LogPushEntry, PushNotification } from "../../models/push";

@Injectable()
export class FcmService {
  private readonly logger = new Logger(FcmService.name);
  private enabled = false;
  private initialized = false;

  constructor(private readonly config: ConfigService) {
    this.enabled = Boolean(this.config.get("Android.Enabled"));
    if (!this.enabled) {
      this.logger.log("Android 推播未啟用");
      return;
    }

    const keyPath = String(this.config.get("Android.KeyPath") ?? "");
    if (!keyPath) {
      this.logger.warn("FCM KeyPath 未設定");
      return;
    }

    const resolvedPath = path.isAbsolute(keyPath)
      ? keyPath
      : path.resolve(process.cwd(), keyPath);

    if (!fs.existsSync(resolvedPath)) {
      this.logger.warn(`FCM 憑證檔案不存在: ${resolvedPath}`);
      return;
    }

    try {
      if (admin.apps.length === 0) {
        const serviceAccount = JSON.parse(fs.readFileSync(resolvedPath, "utf8"));
        const credential = admin.credential.cert(serviceAccount);
        admin.initializeApp({ credential });
        this.logger.log(`FCM 已初始化: KeyPath=${resolvedPath}`);
      } else {
        this.logger.log("FCM 已經初始化過，跳過");
      }
      this.initialized = true;
    } catch (error) {
      this.logger.error("FCM 初始化失敗", error as Error);
    }
  }

  async send(notification: PushNotification): Promise<LogPushEntry[]> {
    const logs: LogPushEntry[] = [];
    const tokens = this.getTokens(notification);

    if (!this.enabled) {
      return tokens.map((token) => ({
        type: "failed-push",
        platform: "android",
        token: this.maskToken(token),
        message: notification.message,
        error: "Android 推播未啟用"
      }));
    }

    if (!this.initialized) {
      return tokens.map((token) => ({
        type: "failed-push",
        platform: "android",
        token: this.maskToken(token),
        message: notification.message,
        error: "FCM 尚未初始化"
      }));
    }

    const batchSize = 500;
    const batches = Math.ceil(tokens.length / batchSize);

    for (let b = 0; b < batches; b += 1) {
      const batchTokens = tokens.slice(b * batchSize, (b + 1) * batchSize);
      const message: admin.messaging.MulticastMessage = {
        tokens: batchTokens,
        notification: this.buildNotification(notification),
        android: this.buildAndroidConfig(notification),
        data: this.buildData(notification)
      };

      try {
        const response = await admin.messaging().sendEachForMulticast(message);
        response.responses.forEach((result, index) => {
          const token = batchTokens[index];
          if (result.success) {
            logs.push({
              type: "succeeded-push",
              platform: "android",
              token: this.maskToken(token),
              message: notification.message
            });
          } else {
            logs.push({
              type: "failed-push",
              platform: "android",
              token: this.maskToken(token),
              message: notification.message,
              error: result.error?.message ?? "FCM 發送失敗"
            });
          }
        });
      } catch (error) {
        const errMessage = error instanceof Error ? error.message : "FCM 發送失敗";
        batchTokens.forEach((token) => {
          logs.push({
            type: "failed-push",
            platform: "android",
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

  private buildAndroidConfig(notification: PushNotification) {
    const androidConfig: admin.messaging.AndroidConfig = {};
    if (notification.priority?.toLowerCase() === "high") {
      androidConfig.priority = "high";
    }

    if (notification.time_to_live) {
      androidConfig.ttl = notification.time_to_live * 1000;
    }

    if (notification.android?.notification) {
      androidConfig.notification = {
        title: notification.android.notification.title ?? notification.title,
        body: notification.android.notification.body ?? notification.message,
        icon: notification.android.notification.icon,
        color: notification.android.notification.color,
        sound: notification.android.notification.sound
      };
    }

    return Object.keys(androidConfig).length > 0 ? androidConfig : undefined;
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
