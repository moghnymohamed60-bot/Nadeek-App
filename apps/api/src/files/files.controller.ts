import { Body, Controller, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { AuthUser, ErrorCodes } from '@sportex/shared';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { AppException } from '../common/exceptions/app.exception';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'application/pdf',
]);
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

@ApiTags('files')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('files')
export class FilesController {
  constructor(private readonly configService: ConfigService) {}

  @Post('presign')
  presign(
    @CurrentUser() user: AuthUser,
    @Body()
    body: { fileName: string; mimeType: string; sizeBytes: number },
  ) {
    if (!ALLOWED_MIME.has(body.mimeType)) {
      throw new AppException(
        ErrorCodes.VALIDATION_ERROR,
        'Only JPEG, PNG, and PDF files are allowed',
        HttpStatus.BAD_REQUEST,
      );
    }
    if (!body.sizeBytes || body.sizeBytes > MAX_SIZE_BYTES) {
      throw new AppException(
        ErrorCodes.VALIDATION_ERROR,
        'File size must be under 10 MB',
        HttpStatus.BAD_REQUEST,
      );
    }

    const endpoint = this.configService.get<string>(
      'S3_ENDPOINT',
      'http://localhost:9000',
    );
    const bucket = this.configService.get<string>('S3_BUCKET', 'sportex-files');
    const safeName = body.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const fileKey = `${user.clubId}/${user.id}/${randomUUID()}-${safeName}`;

    return {
      fileKey,
      uploadUrl: `${endpoint}/${bucket}/${fileKey}`,
    };
  }
}
