import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async createForUser(params: {
    clubId: string;
    userId: string;
    type: string;
    title: string;
    body: string;
    deepLink?: string;
  }) {
    return this.prisma.notification.create({
      data: {
        clubId: params.clubId,
        userId: params.userId,
        type: params.type,
        title: params.title,
        body: params.body,
        deepLink: params.deepLink,
      },
    });
  }
}
