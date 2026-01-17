import { Injectable, Logger } from "@nestjs/common";
import { LogPushEntry, PushNotification } from "../../models/push";

@Injectable()
export class TestPushService {
  private readonly logger = new Logger(TestPushService.name);
  private readonly workerId = process.env.HOSTNAME ?? "node";

  async send(notification: PushNotification): Promise<LogPushEntry[]> {
    const logs: LogPushEntry[] = [];
    const now = new Date();
    const nowStr = now.toISOString();
    const apiReceived = notification.data?.["api_received_at"];
    let elapsedMs: number | undefined;

    if (apiReceived) {
      const parsed = Number(apiReceived);
      if (!Number.isNaN(parsed)) {
        elapsedMs = Date.now() - parsed;
      }
    }

    this.logger.log("===========================================================");
    this.logger.log(`[TestPush] Platform: ${notification.platform}`);
    this.logger.log(`[TestPush] NotifId: ${notification.notif_id ?? "N/A"}`);
    this.logger.log(`[TestPush] WorkerId: ${this.workerId}`);
    this.logger.log(`[TestPush] ProcessedAt: ${nowStr}`);
    this.logger.log(`[TestPush] Title: ${notification.title ?? ""}`);
    this.logger.log(`[TestPush] Message: ${notification.message ?? ""}`);
    if (apiReceived) {
      this.logger.log(`[TestPush] APIReceivedAt: ${apiReceived}`);
    }
    if (elapsedMs !== undefined) {
      this.logger.log(`[TestPush] Elapsed Time: ${elapsedMs.toFixed(2)} ms`);
    }
    this.logger.log("===========================================================");

    const tokens = this.getTokens(notification);
    tokens.forEach((token) => {
      logs.push({
        type: "succeeded-push",
        platform: "testpush",
        token: this.maskToken(token),
        message: notification.message
      });
    });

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
}
