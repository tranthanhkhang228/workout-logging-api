import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';

const docsPath = '/docs';
const openApiPath = '/docs/openapi.json';
const scalarBundle =
  'https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.35.2/dist/browser/standalone.js';
const scalarIntegrity =
  'sha384-oRThv5JrDyOtZwlGYoUT7PHrwVlWKbkkYRytYkdLQIZrMLWFcrZaVVwkWUNch7co';

const scalarPage = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Workout Logging API Reference</title>
  </head>
  <body>
    <script id="api-reference" type="application/json" data-url="${openApiPath}"></script>
    <script src="${scalarBundle}" integrity="${scalarIntegrity}" crossorigin="anonymous"></script>
  </body>
</html>`;

export function configureApp(app: INestApplication): void {
  const defaultHelmet = helmet();
  const docsHelmet = helmet({
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        fontSrc: ["'self'", 'https://fonts.scalar.com', 'data:'],
        upgradeInsecureRequests: null,
      },
    },
  });

  app.use((req: Request, res: Response, next: NextFunction) => {
    const path = req.path.toLowerCase();
    const isDocs = path === docsPath || path === `${docsPath}/`;
    (isDocs ? docsHelmet : defaultHelmet)(req, res, next);
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  const definition = new DocumentBuilder()
    .setTitle('Workout Logging API')
    .setVersion('0.1.0')
    .build();

  SwaggerModule.setup(
    docsPath,
    app,
    () => SwaggerModule.createDocument(app, definition),
    {
      ui: false,
      raw: ['json'],
      jsonDocumentUrl: openApiPath,
    },
  );
  app.getHttpAdapter().get(docsPath, (_req: Request, res: Response) => {
    res.type('html').send(scalarPage);
  });
}
