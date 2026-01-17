import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  Post
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ChannelQueueService } from "../services/channel-queue.service";
import { ApiResponse, Platform, PushNotification, RequestPush } from "../models/push";

@Controller()
export class PushController {
  constructor(
    private readonly queue: ChannelQueueService,
    private readonly config: ConfigService
  ) {}

  @Post("/api/push")
  @HttpCode(200)
  async sendPush(@Body() body: RequestPush): Promise<ApiResponse> {
    if (!body.notifications || body.notifications.length === 0) {
      throw new BadRequestException("Missing notifications field.");
    }

    const iosEnabled = Boolean(this.config.get("Ios.Enabled"));
    const androidEnabled = Boolean(this.config.get("Android.Enabled"));
    const webFcmEnabled = Boolean(this.config.get("WebFcm.Enabled"));
    const webPushEnabled = Boolean(this.config.get("WebPush.Enabled"));
    const testPushEnabled = Boolean(this.config.get("TestPush.Enabled") ?? true);

    let totalCount = 0;

    for (const notification of body.notifications) {
      const normalized = this.normalizeNotification(notification);

      if (!this.hasTargets(normalized)) {
        throw new BadRequestException("Missing tokens or subscriptions field.");
      }

      if (normalized.platform === Platform.WebPush && !normalized.subscriptions?.length) {
        throw new BadRequestException("WebPush requires subscriptions field.");
      }

      this.ensurePlatformEnabled(normalized.platform, {
        iosEnabled,
        androidEnabled,
        webFcmEnabled,
        webPushEnabled,
        testPushEnabled
      });

      await this.queue.enqueue(normalized);
      totalCount += this.countTargets(normalized);
    }

    return {
      success: "ok",
      counts: totalCount,
      logs: []
    };
  }

  private normalizeNotification(notification: PushNotification): PushNotification {
    const normalized: PushNotification = {
      ...notification,
      tokens: notification.tokens ?? []
    };

    const apiReceivedTime = Date.now().toString();
    normalized.data = normalized.data ?? {};
    normalized.data["api_received_at"] = apiReceivedTime;

    if (normalized.to && normalized.tokens && normalized.tokens.length === 0) {
      normalized.tokens.push(normalized.to);
    }

    if (normalized.subscriptions_base64?.length) {
      normalized.subscriptions = normalized.subscriptions ?? [];
      for (const base64 of normalized.subscriptions_base64) {
        if (!base64) {
          continue;
        }
        try {
          const decoded = Buffer.from(base64, "base64").toString("utf8");
          const subscription = JSON.parse(decoded);
          if (subscription?.endpoint && subscription?.keys?.p256dh && subscription?.keys?.auth) {
            normalized.subscriptions.push(subscription);
          }
        } catch {
          continue;
        }
      }
    }

    return normalized;
  }

  private hasTargets(notification: PushNotification): boolean {
    const hasTokens = (notification.tokens?.length ?? 0) > 0;
    const hasSubscriptions = (notification.subscriptions?.length ?? 0) > 0;
    return hasTokens || hasSubscriptions;
  }

  private countTargets(notification: PushNotification): number {
    if (notification.platform === Platform.WebPush) {
      return notification.subscriptions?.length ?? 0;
    }
    return notification.tokens?.length ?? 0;
  }

  private ensurePlatformEnabled(
    platform: Platform,
    flags: {
      iosEnabled: boolean;
      androidEnabled: boolean;
      webFcmEnabled: boolean;
      webPushEnabled: boolean;
      testPushEnabled: boolean;
    }
  ): void {
    if (platform === Platform.IOS && !flags.iosEnabled) {
      throw new ForbiddenException("iOS push is disabled.");
    }
    if (platform === Platform.Android && !flags.androidEnabled) {
      throw new ForbiddenException("Android push is disabled.");
    }
    if (platform === Platform.WebFcm && !flags.webFcmEnabled) {
      throw new ForbiddenException("Web FCM push is disabled.");
    }
    if (platform === Platform.WebPush && !flags.webPushEnabled) {
      throw new ForbiddenException("WebPush is disabled.");
    }
    if (platform === Platform.TestPush && !flags.testPushEnabled) {
      throw new ForbiddenException("TestPush is disabled.");
    }
  }
}
