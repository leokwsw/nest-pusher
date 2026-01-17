import "reflect-metadata";
import {NestFactory} from "@nestjs/core";
import {AppModule} from "./app.module";
import {ConfigService} from "@nestjs/config";
import * as https from "https";
import {loadConfiguration} from "./config/configuration";

async function createApp(httpsOptions?: https.ServerOptions) {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: "*",
    methods: "*",
    allowedHeaders: "*"
  });
  return app;
}

async function bootstrap() {
  const configService = new ConfigService(loadConfiguration());
  const corePort = Number(configService.get("Core.Port")) || 8088;

  const app = await createApp();
  await app.listen(corePort);
}

bootstrap().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack : error}\n`);
  process.exit(1);
});
