import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ChannelQueueService } from "./channel-queue.service";
import { NotificationDispatcherService } from "./notification-dispatcher.service";

@Injectable()
export class PushWorkerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PushWorkerService.name);
  private stopped = false;

  constructor(
    private readonly queue: ChannelQueueService,
    private readonly dispatcher: NotificationDispatcherService
  ) {}

  onModuleInit(): void {
    this.logger.log("[Worker] 背景服務已啟動，等待推播請求...");
    this.runLoop();
  }

  onModuleDestroy(): void {
    this.stopped = true;
    this.queue.stop();
    this.logger.log("[Worker] 背景服務已停止");
  }

  private async runLoop(): Promise<void> {
    while (!this.stopped) {
      try {
        const notification = await this.queue.dequeue();
        const messageId = notification.notif_id ?? "N/A";
        const tokenCount = notification.tokens?.length ?? 0;
        this.logger.log(
          `[Worker → PROCESS] MessageId: ${messageId}, Platform: ${notification.platform}, Tokens: ${tokenCount}`
        );

        void this.dispatcher
          .process(notification)
          .then((logs) => {
            const success = logs.filter((l) => l.type === "succeeded-push").length;
            const failed = logs.filter((l) => l.type === "failed-push").length;
            this.logger.log(
              `[Worker ← DONE] MessageId: ${messageId}, Success: ${success}, Failed: ${failed}`
            );
          })
          .catch((error) => {
            const message = error instanceof Error ? error.message : "unknown error";
            this.logger.error(
              `[Worker ← ERROR] MessageId: ${messageId}, Error: ${message}`
            );
          });
      } catch (error) {
        if (!this.stopped) {
          this.logger.error("[Worker] 讀取佇列失敗", error as Error);
        }
      }
    }
  }
}
