import { ConsoleLogger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from '@/app.module.js';

const bootstrap = async () => {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: new ConsoleLogger({
      json: true,
      logLevels: ['log', 'warn', 'error', 'fatal'],
      redact: ['password', 'authorization'],
    }),
  });
  app.enableCors(); // the web app is served from another origin
  app.enableShutdownHooks(); // every deploy stops the container with SIGTERM

  // Caddy keeps idle connections for 2 minutes. If Node closed them earlier,
  // Caddy could reuse a closed one and answer 502.
  const server = app.getHttpServer();
  server.keepAliveTimeout = 125_000;
  server.headersTimeout = 126_000; // must stay above keepAliveTimeout

  const config = new DocumentBuilder()
    .setTitle('Application API')
    .setDescription('REST API documentation')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('api/docs', app, document);

  await app.listen(app.get(ConfigService).getOrThrow<number>('PORT'));
};

void bootstrap();
