import { Body, Controller, ForbiddenException, Get, HttpCode, Module, Param, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthUser } from '../common/auth-user';
import { AllowSuperAdmin, Client, ClientInfo, CurrentUser, Public } from '../common/decorators';
import { env } from '../config/env';
import { AuthService, SessionResult } from './auth.service';
import { AcceptInviteDto, ForgotPasswordDto, LoginDto, ResetPasswordDto } from './dto/auth.dto';

const COOKIE = 'pf_refresh';
const COOKIE_PATH = '/api/auth';
const strict = () => Throttle({ default: { limit: env.THROTTLE_AUTH_LIMIT, ttl: 60_000 } });

/**
 * CSRF defence for the two cookie-authenticated endpoints (refresh/logout): the cookie is
 * SameSite=Strict AND the request must carry a custom header, which a cross-site form or
 * <img> cannot send and which CORS (locked to our origin) would block for scripts.
 */
function assertCsrfHeader(req: Request) {
  if (req.headers['x-pf-csrf'] !== '1') throw new ForbiddenException('Missing CSRF header');
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  private setRefreshCookie(res: Response, s: SessionResult) {
    res.cookie(COOKIE, s.refreshToken, {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: 'strict',
      path: COOKIE_PATH,
      expires: s.refreshExpiresAt,
    });
  }

  /** The refresh token only ever travels in the httpOnly cookie, never in a response body. */
  private body(s: SessionResult) {
    return { accessToken: s.accessToken, expiresIn: s.expiresIn, user: s.user };
  }

  @Public()
  @strict()
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Client() client: ClientInfo, @Res({ passthrough: true }) res: Response) {
    const s = await this.auth.login(dto, client);
    this.setRefreshCookie(res, s);
    return this.body(s);
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Client() client: ClientInfo, @Res({ passthrough: true }) res: Response) {
    assertCsrfHeader(req);
    try {
      const s = await this.auth.refresh(req.cookies?.[COOKIE], client);
      this.setRefreshCookie(res, s);
      return this.body(s);
    } catch (e) {
      res.clearCookie(COOKIE, { path: COOKIE_PATH });
      throw e;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Client() client: ClientInfo, @Res({ passthrough: true }) res: Response) {
    assertCsrfHeader(req);
    await this.auth.logout(req.cookies?.[COOKIE], client);
    res.clearCookie(COOKIE, { path: COOKIE_PATH });
  }

  @Public()
  @strict()
  @Post('forgot-password')
  @HttpCode(200)
  async forgot(@Body() dto: ForgotPasswordDto, @Client() client: ClientInfo) {
    await this.auth.forgotPassword(dto.email, client);
    return { message: 'If an account exists for that e-mail, a reset link has been sent.' };
  }

  @Public()
  @strict()
  @Post('reset-password')
  @HttpCode(204)
  async reset(@Body() dto: ResetPasswordDto, @Client() client: ClientInfo) {
    await this.auth.resetPassword(dto.token, dto.password, client);
  }

  @Public()
  @strict()
  @Get('invitations/:token')
  invitation(@Param('token') token: string) {
    return this.auth.invitationInfo(token);
  }

  @Public()
  @strict()
  @Post('accept-invite')
  async accept(@Body() dto: AcceptInviteDto, @Client() client: ClientInfo, @Res({ passthrough: true }) res: Response) {
    const s = await this.auth.acceptInvite(dto, client);
    this.setRefreshCookie(res, s);
    return this.body(s);
  }

  @AllowSuperAdmin()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user);
  }
}

@Module({ controllers: [AuthController], providers: [AuthService], exports: [AuthService] })
export class AuthModule {}
