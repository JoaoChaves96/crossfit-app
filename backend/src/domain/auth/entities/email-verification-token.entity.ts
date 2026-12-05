import { Entity, PrimaryColumn, Column, CreateDateColumn, Index } from 'typeorm';

/**
 * A single email-verification request. Same shape and reasoning as
 * PasswordResetTokenEntity: `tokenHash` is sha256(token) hex, the plaintext
 * exists once, in the email; `expiresAt` and `usedAt` are the whole lifecycle.
 */
@Entity('email_verification_tokens')
@Index('IDX_email_verification_tokens_userId', ['userId'])
@Index('IDX_email_verification_tokens_tokenHash', ['tokenHash'], {
  unique: true,
})
export class EmailVerificationTokenEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column('uuid')
  userId: string;

  @Column('varchar')
  tokenHash: string;

  @Column({ type: 'timestamp' })
  expiresAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  usedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;
}
