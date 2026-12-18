import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AppController } from '@/app.controller.js';
import { AppService } from '@/app.service.js';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BooksModule } from '@/books/books.module.js';

@Module({
  imports: [
    // Reads api/.env locally. The production image has no .env file
    // and gets its settings from docker-compose.production.yml.
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.getOrThrow<string>('DATABASE_URL'),
        autoLoadEntities: true,
        synchronize: false, // the schema comes from db/migrations
      }),
    }),
    BooksModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Validates every parameter that declares a schema, e.g. @Body({ schema }).
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
  ],
})
export class AppModule {}
