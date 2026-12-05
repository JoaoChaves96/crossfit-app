import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller';
import { AuthService } from '../../domain/auth/auth.service';
import { PasswordResetService } from '../../domain/auth/password-reset.service';
import { EmailVerificationService } from '../../domain/auth/email-verification.service';
import { SocialLoginService } from '../../domain/auth/social-login.service';
import { GoogleTokenVerifier } from '../../domain/auth/google-token-verifier';
import { PasswordChangeService } from '../../domain/auth/password-change.service';
import { PasswordResetTokenEntity } from '../../domain/auth/entities/password-reset-token.entity';
import { EmailVerificationTokenEntity } from '../../domain/auth/entities/email-verification-token.entity';
import { UserEntity } from '../../domain/user/entities/user.entity';
import { GymStaffEntity } from '../../domain/gym-staff/entities/gym-staff.entity';
import { GymMembershipEntity } from '../../domain/gym-membership/entities/gym-membership.entity';
import { MailModule } from '../../infrastructure/mail/mail.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserEntity,
      GymStaffEntity,
      GymMembershipEntity,
      PasswordResetTokenEntity,
      EmailVerificationTokenEntity,
    ]),
    JwtModule.register({
      secret: process.env.JWT_SECRET,
      signOptions: { expiresIn: '7d' },
    }),
    MailModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordResetService,
    PasswordChangeService,
    EmailVerificationService,
    SocialLoginService,
    GoogleTokenVerifier,
  ],
  // Exported so CreateGymHandler can re-issue a token when a user's gym
  // context changes mid-session (see AuthService.issueTokenForUser).
  exports: [AuthService],
})
export class AuthModule {}
