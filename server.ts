import type pg from "pg";
import { Resend } from "resend";
import type { AuthConfig } from "./config.js";
import { createToken, hashPassword, hashToken, verifyPassword } from "./security.js";

const dayMs = 24 * 60 * 60 * 1000;

export class AuthService {
  private resend?: Resend;

  constructor(private pool: pg.Pool, private config: AuthConfig) {
    this.resend = config.resendApiKey ? new Resend(config.resendApiKey) : undefined;
  }

  async register(emailInput: string, password: string) {
    const email = emailInput.toLowerCase();
    const role = email === this.config.adminEmail ? "admin" : "user";
    const passwordHash = await hashPassword(password);
    const result = await this.pool.query(
      "insert into users(email, password_hash, role) values ($1, $2, $3) returning id, email, role, disabled_at, created_at",
      [email, passwordHash, role]
    );
    await this.audit(result.rows[0].id, "register", {});
    return result.rows[0];
  }

  async login(emailInput: string, password: string) {
    const email = emailInput.toLowerCase();
    const result = await this.pool.query("select * from users where email = $1", [email]);
    const user = result.rows[0];
    if (!user || user.disabled_at || !(await verifyPassword(user.password_hash, password))) {
      throw new Error("Invalid credentials or disabled account");
    }
    const token = createToken();
    await this.pool.query(
      "insert into sessions(user_id, token_hash, expires_at) values ($1, $2, now() + interval '24 hours')",
      [user.id, hashToken(token)]
    );
    await this.audit(user.id, "login", {});
    return { token, user: publicUser(user) };
  }

  async requireSession(token?: string) {
    if (!token) throw new Error("Missing session token");
    const result = await this.pool.query(
      `select u.* from sessions s
       join users u on u.id = s.user_id
       where s.token_hash = $1 and s.revoked_at is null and s.expires_at > now() and u.disabled_at is null`,
      [hashToken(token)]
    );
    const user = result.rows[0];
    if (!user) throw new Error("Invalid session");
    return publicUser(user);
  }

  async requestPasswordReset(emailInput: string) {
    const email = emailInput.toLowerCase();
    const userResult = await this.pool.query("select * from users where email = $1", [email]);
    const user = userResult.rows[0];
    if (!user) return;
    const token = createToken();
    await this.pool.query(
      "insert into password_reset_tokens(user_id, token_hash, expires_at) values ($1, $2, now() + interval '30 minutes')",
      [user.id, hashToken(token)]
    );
    const resetUrl = `${this.config.publicAuthBaseUrl}/reset-password?token=${token}`;
    await this.audit(user.id, "password-reset-requested", {});
    if (!this.resend) {
      console.log(`Password reset link for ${email}: ${resetUrl}`);
      return;
    }
    await this.resend.emails.send({
      from: this.config.passwordResetFrom,
      to: email,
      subject: "Reset your IP Tracker password",
      text: `Reset your password: ${resetUrl}\n\nThis link expires in 30 minutes.`
    });
  }

  async resetPassword(token: string, password: string) {
    const tokenHash = hashToken(token);
    const result = await this.pool.query(
      `select prt.*, u.email from password_reset_tokens prt
       join users u on u.id = prt.user_id
       where prt.token_hash = $1 and prt.used_at is null and prt.expires_at > now()`,
      [tokenHash]
    );
    const reset = result.rows[0];
    if (!reset) throw new Error("Invalid or expired reset token");
    await this.pool.query("update users set password_hash = $1 where id = $2", [await hashPassword(password), reset.user_id]);
    await this.pool.query("update password_reset_tokens set used_at = now() where id = $1", [reset.id]);
    await this.pool.query("update sessions set revoked_at = now() where user_id = $1", [reset.user_id]);
    await this.audit(reset.user_id, "password-reset-completed", {});
  }

  async listUsers() {
    const result = await this.pool.query("select id, email, role, disabled_at, created_at from users order by created_at desc");
    return result.rows;
  }

  async disableUser(userId: string, adminId: string) {
    await this.pool.query("update users set disabled_at = coalesce(disabled_at, now()) where id = $1 and role <> 'admin'", [userId]);
    await this.pool.query("update sessions set revoked_at = now() where user_id = $1", [userId]);
    await this.audit(userId, "account-disabled", { disabledBy: adminId });
  }

  async listAudit(filters: { userId?: string; eventType?: string }) {
    const clauses: string[] = [];
    const values: string[] = [];
    if (filters.userId) {
      values.push(filters.userId);
      clauses.push(`user_id = $${values.length}`);
    }
    if (filters.eventType) {
      values.push(filters.eventType);
      clauses.push(`event_type = $${values.length}`);
    }
    const where = clauses.length ? `where ${clauses.join(" and ")}` : "";
    const result = await this.pool.query(`select * from auth_audit_events ${where} order by created_at desc limit 500`, values);
    return result.rows;
  }

  private async audit(userId: string | null, eventType: string, metadata: object) {
    await this.pool.query("insert into auth_audit_events(user_id, event_type, metadata) values ($1, $2, $3)", [
      userId,
      eventType,
      metadata
    ]);
  }
}

function publicUser(user: { id: string; email: string; role: "admin" | "user"; disabled_at?: Date | null }) {
  return { id: user.id, email: user.email, role: user.role, disabled: Boolean(user.disabled_at) };
}
