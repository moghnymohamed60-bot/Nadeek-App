import {
  Body, Controller, Get, Header, HttpCode, Param, Post, StreamableFile, UploadedFile, UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import { AuthUser, AvatarSchema, MAX_DOCUMENT_BYTES, PresignInput, PresignSchema } from '@sportex/shared';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { ZBody } from '../common/decorators/zbody.decorator';
import { invalid, notFound } from '../common/errors';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { requireMember } from '../common/members.access';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from './storage.service';

@ApiTags('files')
@Controller('files')
export class FilesController {
  constructor(
    private readonly storage: StorageService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('presign')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  presign(@CurrentUser() user: AuthUser, @ZBody(PresignSchema) body: PresignInput) {
    return this.storage.createUpload(user, body);
  }

  /** Stands in for S3 when STORAGE_DRIVER=local. The signature in the form is the permission. */
  @Post('local')
  @HttpCode(204)
  @ApiExcludeEndpoint()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1 } }))
  async uploadLocal(
    @Body() fields: Record<string, string>,
    @UploadedFile() file?: { buffer: Buffer },
  ) {
    if (!file) throw invalid('No file was sent', 'file');
    await this.storage.saveLocal(fields, file.buffer);
  }

  @Post('avatar')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async setAvatar(@CurrentUser() user: AuthUser, @ZBody(AvatarSchema) body: { fileKey: string }) {
    const memberId = requireMember(user);
    await this.storage.assertUploaded(user, body.fileKey);
    const mime = /\.png$/i.test(body.fileKey) ? 'image/png' : 'image/jpeg';
    if ((await this.storage.scan(body.fileKey, mime)) !== 'CLEAN') {
      throw invalid('Use a JPEG or PNG photo', 'fileKey');
    }
    await this.prisma.member.update({ where: { id: memberId }, data: { avatarUrl: body.fileKey } });
    return { ok: true };
  }

  /** Visible to the member, the family and club staff. */
  @Get('avatar/:memberId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Header('Cache-Control', 'private, max-age=300')
  async avatar(@CurrentUser() user: AuthUser, @Param('memberId') memberId: string) {
    if (user.role === 'MEMBER' && memberId !== user.memberId) {
      const link = await this.prisma.familyLink.findFirst({
        where: { ownerMemberId: requireMember(user), memberId, guardianVerifiedAt: { not: null } },
      });
      if (!link) throw notFound('Photo');
    }
    const member = await this.prisma.member.findFirst({
      where: { id: memberId, clubId: user.clubId },
      select: { avatarUrl: true },
    });
    if (!member?.avatarUrl) throw notFound('Photo');
    const type = /\.png$/i.test(member.avatarUrl) ? 'image/png' : 'image/jpeg';
    return new StreamableFile(await this.storage.read(member.avatarUrl), { type });
  }
}
