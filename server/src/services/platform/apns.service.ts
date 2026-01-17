import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import apn from "apn";
import { LogPushEntry, Platform, PushNotification } from "../../models/push";

@Injectable()
export class ApnsService {
  private readonly logger = new Logger(ApnsService.name);
  private provider?: apn.Provider;
  private enabled = false;
  private topic?: string;

  constructor(private readonly config: ConfigService) {
    this.enabled = Boolean(this.config.get("Ios.Enabled"));
    if (!this.enabled) {
      this.logger.log("iOS 推播未啟用");
      return;
    }

    const authType = String(this.config.get("Ios.AuthType") ?? "P12").toUpperCase();
    const production = Boolean(this.config.get("Ios.Production"));

    if (authType === "P8") {
      const keyPath = String(this.config.get("Ios.P8.KeyPath") ?? "");
      const keyId = String(this.config.get("Ios.P8.KeyId") ?? "");
      const teamId = String(this.config.get("Ios.P8.TeamId") ?? "");
      const bundleId = String(this.config.get("Ios.P8.BundleId") ?? "");

      if (keyPath && keyId && teamId && bundleId) {
        this.provider = new apn.Provider({
          token: {
            key: keyPath,
            keyId,
            teamId
          },
          production
        });
        this.topic = bundleId;
        this.logger.log(
          `APNS JWT 模式已初始化: BundleId=${bundleId}, KeyId=${keyId}, Production=${production}`
        );
      } else {
        this.logger.warn("APNS P8 配置不完整，將無法發送推播");
      }
    } else {
      const keyPath = String(this.config.get("Ios.P12.KeyPath") ?? "");
      const password = String(this.config.get("Ios.P12.Password") ?? "");

      if (keyPath) {
        this.provider = new apn.Provider({
          pfx: keyPath,
          passphrase: password || undefined,
          production
        });
        this.logger.log(
          `APNS P12 模式已初始化: KeyPath=${keyPath}, Production=${production}`
        );
      } else {
        this.logger.warn("APNS P12 憑證檔案不存在或未設定，將無法發送推播");
      }
    }
  }

  async send(notification: PushNotification): Promise<LogPushEntry[]> {
    const logs: LogPushEntry[] = [];
    const tokens = this.getTokens(notification);

    if (!this.enabled) {
      return tokens.map((token) => ({
        type: "failed-push",
        platform: "ios",
        token: this.maskToken(token),
        message: notification.message,
        error: "iOS 推播未啟用"
      }));
    }

    if (!this.provider) {
      return tokens.map((token) => ({
        type: "failed-push",
        platform: "ios",
        token: this.maskToken(token),
        message: notification.message,
        error: "APNS 客戶端未正確初始化"
      }));
    }

    for (const token of tokens) {
      const log: LogPushEntry = {
        platform: "ios",
        token: this.maskToken(token),
        message: notification.message
      };

      try {
        const apnNotification = new apn.Notification();
        apnNotification.topic = this.topic;
        apnNotification.pushType = this.getPushType(notification);
        apnNotification.alert = {
          title: notification.title ?? undefined,
          body: notification.message ?? undefined
        };

        if (notification.badge !== undefined) {
          apnNotification.badge = notification.badge;
        }

        if (notification.sound) {
          apnNotification.sound = notification.sound;
        }

        if (notification.content_available) {
          apnNotification.contentAvailable = true;
        }

        if (notification.mutable_content) {
          apnNotification.mutableContent = true;
        }

        if (notification.category) {
          apnNotification.category = notification.category;
        }

        if (notification.priority?.toLowerCase() === "high") {
          apnNotification.priority = 10;
        } else if (notification.priority) {
          apnNotification.priority = 5;
        }

        if (notification.data) {
          apnNotification.payload = notification.data;
        }

        const response = await this.provider.send(apnNotification, token);

        if (response.failed.length === 0) {
          log.type = "succeeded-push";
          this.logger.log(`iOS 推播發送成功: Token=${this.maskToken(token)}`);
        } else {
          log.type = "failed-push";
          log.error = response.failed[0]?.response?.reason ?? "APNS 發送失敗";
          this.logger.warn(
            `iOS 推播發送失敗: Token=${this.maskToken(token)}, Reason=${log.error}`
          );
        }
      } catch (error) {
        log.type = "failed-push";
        log.error = error instanceof Error ? error.message : "未知錯誤";
        this.logger.error(
          `發送 iOS 推播失敗: Token=${this.maskToken(token)}`,
          error instanceof Error ? error.stack : undefined
        );
      }

      logs.push(log);
    }

    return logs;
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

  private getPushType(notification: PushNotification): apn.PushType {
    if (notification.push_type) {
      const pushType = notification.push_type.toLowerCase();
      if (
        pushType === "voip" ||
        pushType === "location" ||
        pushType === "complication" ||
        pushType === "fileprovider" ||
        pushType === "mdm"
      ) {
        return pushType as apn.PushType;
      }
      if (pushType === "background") {
        return "background";
      }
    }

    if (notification.content_available) {
      return "background";
    }

    return "alert";
  }
}
