import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import webpush from "web-push";
import { LogPushEntry, PushNotification, WebPushSubscription } from "../../models/push";

@Injectable()
export class WebPushService {
  private readonly logger = new Logger(WebPushService.name);
  private enabled = false;

  constructor(private readonly config: ConfigService) {
    this.enabled = Boolean(this.config.get("WebPush.Enabled"));
    if (!this.enabled) {
      this.logger.log("WebPush 推播未啟用");
      return;
    }

    const vapidPublicKey = String(this.config.get("WebPush.VapidPublicKey") ?? "");
    const vapidPrivateKey = String(this.config.get("WebPush.VapidPrivateKey") ?? "");
    const vapidSubject = String(this.config.get("WebPush.VapidSubject") ?? "");

    if (vapidPublicKey && vapidPrivateKey) {
      webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
      this.logger.log(`WebPush VAPID 認證已設定: ${vapidSubject}`);
    } else {
      this.logger.warn("WebPush VAPID 金鑰未設定，無法發送推播");
    }
  }

  async send(notification: PushNotification): Promise<LogPushEntry[]> {
    const logs: LogPushEntry[] = [];
    const subscriptions = this.getSubscriptions(notification);

    if (!this.enabled) {
      return subscriptions.map((sub) => ({
        type: "failed-push",
        platform: "webpush",
        token: this.maskEndpoint(sub.endpoint),
        message: notification.message,
        error: "WebPush 推播未啟用"
      }));
    }

    if (subscriptions.length === 0) {
      this.logger.warn("沒有有效的 Web Push 訂閱");
      return logs;
    }

    const ttl = Number(this.config.get("WebPush.TimeToLive")) || 3600;
    const payload = this.preparePayload(notification);

    for (const subscription of subscriptions) {
      try {
        await webpush.sendNotification(subscription, payload, { TTL: ttl });
        logs.push({
          type: "succeeded-push",
          platform: "webpush",
          token: this.maskEndpoint(subscription.endpoint),
          message: notification.message
        });
      } catch (error) {
        logs.push({
          type: "failed-push",
          platform: "webpush",
          token: this.maskEndpoint(subscription.endpoint),
          message: notification.message,
          error: error instanceof Error ? error.message : "Web Push 發送失敗"
        });
      }
    }

    return logs;
  }

  private getSubscriptions(notification: PushNotification): WebPushSubscription[] {
    return (
      notification.subscriptions?.filter(
        (s) => s.endpoint && s.keys?.p256dh && s.keys?.auth
      ) ?? []
    );
  }

  private preparePayload(notification: PushNotification): string {
    const payload: Record<string, unknown> = {};

    if (notification.title) {
      payload.title = notification.title;
    }
    if (notification.message) {
      payload.body = notification.message;
    }
    if (notification.image) {
      payload.image = notification.image;
    }

    if (notification.web_push?.icon) {
      payload.icon = notification.web_push.icon;
    }
    if (notification.web_push?.badge) {
      payload.badge = notification.web_push.badge;
    }
    if (notification.web_push?.link) {
      payload.data = { url: notification.web_push.link };
    }

    if (notification.data) {
      Object.assign(payload, notification.data);
    }

    return JSON.stringify(payload);
  }

  private maskEndpoint(endpoint: string): string {
    if (!endpoint) {
      return "*******";
    }
    try {
      const url = new URL(endpoint);
      const path = url.pathname;
      const tail = path.slice(-Math.min(8, path.length));
      return `${url.protocol}//${url.host}...${tail}`;
    } catch {
      if (endpoint.length < 10) {
        return "*******";
      }
      return `${endpoint.slice(0, 4)}...${endpoint.slice(-4)}`;
    }
  }
}
