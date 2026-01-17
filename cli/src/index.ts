import { Command } from "commander";
import axios from "axios";
import https from "https";
import fs from "fs";

type Platform = "ios" | "android" | "webfcm" | "webpush" | "testpush";

interface PushNotification {
  platform: number;
  to?: string;
  tokens?: string[];
  topic?: string;
  message?: string;
  title?: string;
  subscriptions_base64?: string[];
  data?: Record<string, unknown>;
  priority?: string;
  sound?: string;
  badge?: number;
}

const program = new Command();
program.name("nest-push").description("Nest-Push - 推播通知命令列工具").version("1.0.0");

const defaultUrl = "http://your_nest_push_com:8088";

function createHttpClient(baseUrl: string) {
  if (baseUrl.startsWith("https://")) {
    return axios.create({
      httpsAgent: new https.Agent({ rejectUnauthorized: false })
    });
  }
  return axios.create();
}

function normalizePlatform(platform: string): number {
  const normalized = platform.toLowerCase() as Platform;
  switch (normalized) {
    case "ios":
      return 1;
    case "android":
      return 2;
    case "webfcm":
      return 3;
    case "webpush":
      return 4;
    case "testpush":
      return 5;
    default:
      throw new Error(`不支援的平台: ${platform}`);
  }
}

function convertSubscriptionToBase64(subscription: string): string {
  const trimmed = subscription.trimStart();
  if (trimmed.startsWith("{")) {
    const bytes = Buffer.from(trimmed, "utf8");
    return bytes.toString("base64");
  }
  return trimmed;
}

program
  .command("config")
  .description("查詢目前配置")
  .option("--json", "輸出為 JSON 格式")
  .option("--url, --server <url>", "Nest-Push 伺服器 URL")
  .action(async (options) => {
    const serverUrl = options.url ?? defaultUrl;
    const client = createHttpClient(serverUrl);

    try {
      console.log("查詢配置資訊");
      console.log(`伺服器: ${serverUrl}`);
      console.log("");

      const response = await client.get(new URL("/api/config", serverUrl).toString());
      if (options.json) {
        console.log(JSON.stringify(response.data, null, 2));
      } else {
        console.log("Nest-Push 配置:");
        console.log(JSON.stringify(response.data, null, 2));
      }
    } catch (error) {
      console.error(`✗ 查詢失敗: ${error instanceof Error ? error.message : error}`);
      process.exit(1);
    }
  });

program
  .command("stat")
  .description("查詢統計資訊")
  .option("--type, -t <type>", "統計類型 (app, runtime, sys)")
  .option("--url, --server <url>", "Nest-Push 伺服器 URL")
  .action(async (options) => {
    const serverUrl = options.url ?? defaultUrl;
    const type = options.type ?? "app";
    const client = createHttpClient(serverUrl);

    const endpoint =
      type.toLowerCase() === "runtime"
        ? "/api/stat/runtime"
        : type.toLowerCase() === "sys"
        ? "/sys/stats"
        : "/api/stat/app";

    try {
      console.log(`查詢統計資訊: ${type}`);
      console.log(`伺服器: ${serverUrl}`);
      console.log("");

      const response = await client.get(new URL(endpoint, serverUrl).toString());
      console.log(JSON.stringify(response.data, null, 2));
    } catch (error) {
      console.error(`✗ 查詢失敗: ${error instanceof Error ? error.message : error}`);
      process.exit(1);
    }
  });

program
  .command("push")
  .description("發送推播通知")
  .requiredOption("--platform, -p <platform>", "平台 (ios, android, webfcm, webpush, testpush)")
  .option("--token, -t <token>", "設備 Token")
  .option("--tokens <tokens>", "多個 Token (逗號分隔)")
  .requiredOption("--message, -m <message>", "推播訊息")
  .option("--title <title>", "推播標題")
  .option("--subscription, -s <subscription>", "WebPush Subscription JSON")
  .option("--subscriptions <subscriptions>", "多個 WebPush Subscription (Base64, 逗號分隔)")
  .option("--subscription-file, -f <path>", "WebPush Subscription 檔案路徑 (支援 JSON 或 Base64)")
  .option("--topic <topic>", "Topic 推播")
  .option("--data, -d <data>", "自訂資料 (JSON)")
  .option("--priority <priority>", "優先級 (normal, high)")
  .option("--sound <sound>", "提示音")
  .option("--badge <badge>", "徽章數字")
  .option("--url, --server <url>", "Nest-Push 伺服器 URL")
  .action(async (options) => {
    const serverUrl = options.url ?? defaultUrl;
    const client = createHttpClient(serverUrl);

    const platform = normalizePlatform(options.platform);
    const message = options.message as string;
    const title = options.title as string | undefined;
    const topic = options.topic as string | undefined;
    const data = options.data as string | undefined;
    const priority = options.priority as string | undefined;
    const sound = options.sound as string | undefined;
    const badge = options.badge ? Number(options.badge) : undefined;

    const allTokens: string[] = [];
    if (options.token) {
      allTokens.push(options.token);
    }
    if (options.tokens) {
      const list = String(options.tokens)
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0);
      allTokens.push(...list);
    }

    const subscriptionBase64: string[] = [];
    if (options.subscription) {
      subscriptionBase64.push(convertSubscriptionToBase64(options.subscription));
    }
    if (options.subscriptions) {
      const list = String(options.subscriptions)
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      subscriptionBase64.push(...list);
    }
    if (options.subscriptionFile) {
      if (!fs.existsSync(options.subscriptionFile)) {
        console.error(`找不到檔案: ${options.subscriptionFile}`);
        process.exit(1);
      }
      const content = fs.readFileSync(options.subscriptionFile, "utf8");
      subscriptionBase64.push(convertSubscriptionToBase64(content));
    }

    const notification: PushNotification = {
      platform,
      message,
      title
    };

    if (allTokens.length === 1) {
      notification.to = allTokens[0];
    } else if (allTokens.length > 1) {
      notification.tokens = allTokens;
    }

    if (topic) {
      notification.topic = topic;
    }

    if (data) {
      try {
        notification.data = JSON.parse(data);
      } catch (error) {
        console.error(`無效的 JSON 格式 --data: ${error instanceof Error ? error.message : error}`);
        process.exit(1);
      }
    }

    notification.priority = priority ?? "normal";
    if (sound) {
      notification.sound = sound;
    }
    if (badge && badge > 0) {
      notification.badge = badge;
    }

    if (subscriptionBase64.length > 0) {
      notification.subscriptions_base64 = subscriptionBase64;
    }

    const request = { notifications: [notification] };

    try {
      console.log(`發送推播到 ${serverUrl}...`);
      console.log(`平台: ${options.platform}`);
      console.log(`訊息: ${notification.message}`);
      if (notification.title) {
        console.log(`標題: ${notification.title}`);
      }
      console.log(`Token 數量: ${notification.tokens?.length ?? 0}`);
      console.log("");

      const response = await client.post(
        new URL("/api/push", serverUrl).toString(),
        request
      );
      console.log("✓ 推播發送成功");
      console.log(JSON.stringify(response.data, null, 2));
    } catch (error) {
      if (axios.isAxiosError(error)) {
        console.error(`✗ 推播發送失敗: ${error.response?.status}`);
        console.error(JSON.stringify(error.response?.data ?? {}, null, 2));
      } else {
        console.error(`✗ 發生錯誤: ${error instanceof Error ? error.message : error}`);
      }
      process.exit(1);
    }
  });

program.parseAsync(process.argv);
