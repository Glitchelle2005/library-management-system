import { Controller, Get } from '@nestjs/common';
import { BookingsService } from './bookings.service';

@Controller('spaces')
export class SpacesController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get()
  findAll() {
    return this.bookingsService.findAllSpaces();
  }
}
