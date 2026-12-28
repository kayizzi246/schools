import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { csrfGuard } from './common/csrf.middleware';
import { AllExceptionsFilter } from './common/http-exception.filter';
import { env } from './config/env';
import { webOrigins } from './config/origins';

/** Shared app setup, used by main.ts and by e2e tests. */
export function configureApp(app: INestApplication) {
  app.useLogger(app.get(Logger));
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cookieParser());
  app.use(csrfGuard);
  // maxAge: the browser keeps the CORS pre-check for a day instead of repeating it before every POST.
  app.enableCors({ origin: webOrigins(env.WEB_ORIGIN), credentials: true, maxAge: 86400 });
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  const config = new DocumentBuilder()
    .setTitle('SchoolsPortal UG API')
    .setVersion('1.0')
    .addCookieAuth('access_token')
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  return app;
}
