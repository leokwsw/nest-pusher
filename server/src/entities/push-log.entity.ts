import { Column, Entity, Index, PrimaryColumn } from "typeorm";
import { Platform } from "../models/push";

@Entity({ name: "push_logs" })
@Index(["token", "platform"])
@Index(["status", "created_at"])
@Index(["created_at"])
export class PushLogEntity {
  @PrimaryColumn({ type: "varchar", length: 36 })
  id!: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  notif_id?: string;

  @Column({ type: "integer" })
  platform!: Platform;

  @Column({ type: "varchar", length: 500 })
  token!: string;

  @Column({ type: "varchar", length: 1000, nullable: true })
  message?: string;

  @Column({ type: "varchar", length: 500, nullable: true })
  title?: string;

  @Column({ type: "integer" })
  status!: number;

  @Column({ type: "varchar", length: 50, nullable: true })
  error_code?: string;

  @Column({ type: "varchar", length: 500, nullable: true })
  error_message?: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  apns_id?: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  fcm_message_id?: string;

  @Column({ type: "integer" })
  created_at!: number;

  @Column({ type: "integer", nullable: true })
  processed_at?: number;

  @Column({ type: "varchar", length: 100, nullable: true })
  worker_id?: string;

  @Column({ type: "integer", default: 0 })
  retry_count!: number;
}
