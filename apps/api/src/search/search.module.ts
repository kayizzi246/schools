import { Module } from '@nestjs/common';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';

import { PlacesService } from './places.service';

@Module({
  controllers: [SearchController],
  providers: [SearchService, PlacesService],
  exports: [SearchService],
})
export class SearchModule {}
