import { Check, Column, CreateDateColumn, Entity, PrimaryColumn, Unique, UpdateDateColumn } from "typeorm";

@Entity({ name: "app_user" })
@Unique("uq_app_user_email", ["email"])
@Check("ck_app_user_email_lowercase", `"email" = lower("email")`)
export class AppUserEntity {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()", primaryKeyConstraintName: "pk_app_user" })
  id: string;

  @Column({ type: "text" })
  email: string;

  /** Left out of normal queries, so it cannot reach a response by accident. */
  @Column({ type: "text", select: false })
  passwordHash: string;

  @CreateDateColumn({ type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  updatedAt: Date;
}
