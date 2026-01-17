export enum Platform {
  IOS = 1,
  Android = 2,
  WebFcm = 3,
  WebPush = 4,
  TestPush = 5
}

export interface PushKeys {
  p256dh: string;
  auth: string;
}

export interface WebPushSubscription {
  endpoint: string;
  keys: PushKeys;
}

export interface Alert {
  title?: string;
  body?: string;
  subtitle?: string;
  action?: string;
  action_loc_key?: string;
  launchImage?: string;
  loc_args?: string[];
  loc_key?: string;
  title_loc_args?: string[];
  title_loc_key?: string;
}

export interface AndroidNotification {
  title?: string;
  body?: string;
  icon?: string;
  image?: string;
  sound?: string;
  color?: string;
  tag?: string;
  click_action?: string;
  body_loc_key?: string;
  title_loc_key?: string;
}

export interface FcmOptions {
  analytics_label?: string;
}

export interface AndroidConfig {
  notification?: AndroidNotification;
  fcm_options?: FcmOptions;
}

export interface WebPushNotificationConfig {
  link?: string;
  icon?: string;
  badge?: string;
}

export interface PushNotification {
  notif_id?: string;
  to?: string;
  topic?: string;
  tokens?: string[];
  platform: Platform;
  message?: string;
  title?: string;
  image?: string;
  priority?: string;
  content_available?: boolean;
  mutable_content?: boolean;
  sound?: string;
  data?: Record<string, unknown>;
  retry?: number;
  badge?: number;
  category?: string;
  alert?: Alert;
  apns_id?: string;
  collapse_id?: string;
  push_type?: string;
  "thread-id"?: string;
  expiration?: number;
  production?: boolean;
  development?: boolean;
  interruption_level?: string;
  notification?: AndroidNotification;
  android?: AndroidConfig;
  fcm_options?: FcmOptions;
  condition?: string;
  time_to_live?: number;
  web_push?: WebPushNotificationConfig;
  subscriptions?: WebPushSubscription[];
  subscriptions_base64?: string[];
}

export interface RequestPush {
  notifications?: PushNotification[];
}

export interface LogPushEntry {
  type?: "succeeded-push" | "failed-push";
  platform?: string;
  token?: string;
  message?: string;
  error?: string;
}

export interface ApiResponse {
  success: "ok" | "error";
  counts: number;
  logs: LogPushEntry[];
}

export interface AppStatus {
  version?: string;
  success_tasks: number;
  failure_tasks: number;
  submitted_tasks: number;
  total_count: number;
  ios?: PlatformStatus;
  android?: PlatformStatus;
}

export interface PlatformStatus {
  push_success: number;
  push_error: number;
}

export interface RuntimeStatus {
  node_version: string;
  os: string;
  processor_count: number;
  working_set_mb: number;
  heap_used_mb: number;
  heap_total_mb: number;
  uptime_seconds: number;
}

export interface SystemStats {
  pid: number;
  uptime: string;
  total_response_time: string;
  average_response_time: string;
  total_status_code_count: Record<string, number>;
}
