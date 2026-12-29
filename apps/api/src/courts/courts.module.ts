import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { CourtsController } from './courts.controller';

@Module({ imports: [BookingsModule], controllers: [CourtsController] })
export class CourtsModule {}
