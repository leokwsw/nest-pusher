import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PushNotification } from "../models/push";

type FullMode = "wait" | "dropnewest" | "dropoldest" | "dropwrite";

@Injectable()
export class ChannelQueueService {
  private readonly logger = new Logger(ChannelQueueService.name);
  private readonly capacity: number;
  private readonly fullMode: FullMode;
  private readonly queue: PushNotification[] = [];
  private readonly waitingReaders: Array<(item: PushNotification) => void> = [];
  private readonly waitingWriters: Array<() => void> = [];
  private isStopped = false;

  constructor(configService: ConfigService) {
    const capacity =
      Number(configService.get("Queue.Channel.Capacity")) || 1000;
    const modeRaw = String(
      configService.get("Queue.Channel.FullMode") ?? "Wait"
    ).toLowerCase();

    this.capacity = capacity > 0 ? capacity : 1000;
    this.fullMode = (["wait", "dropnewest", "dropoldest", "dropwrite"].includes(
      modeRaw
    )
      ? modeRaw
      : "wait") as FullMode;

    this.logger.log(
      `[Channel] 已初始化 (Capacity: ${this.capacity}, FullMode: ${this.fullMode})`
    );
  }

  async enqueue(notification: PushNotification): Promise<void> {
    if (this.isStopped) {
      throw new Error("Channel 已停止");
    }

    if (this.waitingReaders.length > 0) {
      const resolve = this.waitingReaders.shift();
      if (resolve) {
        resolve(notification);
      }
      this.logEnqueue(notification);
      return;
    }

    if (this.queue.length < this.capacity) {
      this.queue.push(notification);
      this.logEnqueue(notification);
      return;
    }

    switch (this.fullMode) {
      case "dropnewest":
        this.logger.warn("[Channel] 佇列已滿，丟棄最新訊息");
        return;
      case "dropoldest":
        this.queue.shift();
        this.queue.push(notification);
        this.logger.warn("[Channel] 佇列已滿，丟棄最舊訊息");
        this.logEnqueue(notification);
        return;
      case "dropwrite":
        this.logger.error("[Channel] 佇列已滿，寫入失敗");
        throw new Error("Queue is full");
      case "wait":
      default:
        await new Promise<void>((resolve) => {
          this.waitingWriters.push(resolve);
        });
        return this.enqueue(notification);
    }
  }

  async dequeue(): Promise<PushNotification> {
    if (this.queue.length > 0) {
      const item = this.queue.shift() as PushNotification;
      this.wakeWriter();
      this.logDequeue(item);
      return item;
    }

    return await new Promise<PushNotification>((resolve) => {
      this.waitingReaders.push(resolve);
    });
  }

  stop(): void {
    this.isStopped = true;
    this.logger.log("[Channel] 已停止");
  }

  private wakeWriter(): void {
    const resolve = this.waitingWriters.shift();
    if (resolve) {
      resolve();
    }
  }

  private logEnqueue(notification: PushNotification): void {
    const messageId = notification.notif_id ?? "N/A";
    const tokenCount = notification.tokens?.length ?? 0;
    this.logger.log(
      `[Channel → ENQUEUE] MessageId: ${messageId}, Platform: ${notification.platform}, Tokens: ${tokenCount}`
    );
  }

  private logDequeue(notification: PushNotification): void {
    const messageId = notification.notif_id ?? "N/A";
    this.logger.log(
      `[Channel ← DEQUEUE] MessageId: ${messageId}, Platform: ${notification.platform}`
    );
  }
}
