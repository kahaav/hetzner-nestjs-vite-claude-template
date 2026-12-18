import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AppController } from '@/app.controller.js';
import { AppService } from '@/app.service.js';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BooksModule } from '@/books/books.module.js';
import { validateEnv } from '@/config/env.js';

@Module({
  imports: [
    // Reads api/.env locally. The production image has no .env file
    // and gets its settings from docker-compose.production.yml.
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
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
    // Validates every parameter typed with a DTO class, drops the properties
    // the class doesn't have and applies its @Transform() and @Type().
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true, transform: true }),
    },
  ],
})
export class AppModule {}
