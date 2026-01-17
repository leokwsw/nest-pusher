import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { loadConfiguration } from "./config/configuration";
import { PushLogEntity } from "./entities/push-log.entity";
import { ConfigController } from "./controllers/config.controller";
import { HealthController } from "./controllers/health.controller";
import { StatsController } from "./controllers/stats.controller";
import { PushController } from "./controllers/push.controller";
import { ChannelQueueService } from "./services/channel-queue.service";
import { NotificationDispatcherService } from "./services/notification-dispatcher.service";
import { PushWorkerService } from "./services/push-worker.service";
import { PushLogService } from "./services/push-log.service";
import { ApnsService } from "./services/platform/apns.service";
import { FcmService } from "./services/platform/fcm.service";
import { WebFcmService } from "./services/platform/webfcm.service";
import { WebPushService } from "./services/platform/webpush.service";
import { TestPushService } from "./services/platform/testpush.service";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [loadConfiguration]
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: "sqlite",
        database: configService.get("Database.Path") ?? "nestpusher.db",
        entities: [PushLogEntity],
        synchronize: true
      })
    }),
    TypeOrmModule.forFeature([PushLogEntity])
  ],
  controllers: [ConfigController, HealthController, StatsController, PushController],
  providers: [
    ChannelQueueService,
    NotificationDispatcherService,
    PushWorkerService,
    PushLogService,
    ApnsService,
    FcmService,
    WebFcmService,
    WebPushService,
    TestPushService
  ]
})
export class AppModule {}
