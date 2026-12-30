import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { PrivacyExceptionFilter } from './common/filters/privacy-exception.filter.js';
import { createProxyTrustFunction } from './common/ip/client-ip.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const port = configService.getOrThrow<number>('port');
  const corsOrigins = configService.getOrThrow<string[]>('corsOrigins');
  const trustedProxyRanges = configService.getOrThrow<string[]>('trustedProxyRanges');
  const trustProxy = createProxyTrustFunction(trustedProxyRanges);

  app.getHttpAdapter().getInstance().set('trust proxy', trustProxy);
  app.enableCors({ origin: corsOrigins });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new PrivacyExceptionFilter());

  await app.listen(port, '0.0.0.0');
}

await bootstrap();
