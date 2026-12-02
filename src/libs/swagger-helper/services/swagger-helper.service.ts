import { randomBytes } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import {
  OpenAPIObject,
  ReferenceObject,
  SchemaObject,
  SecurityRequirementObject
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import helmet from 'helmet';
import { apiReference } from '@scalar/nestjs-api-reference';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { SWAGGER_CONSTANTS } from '~/libs/swagger-helper/constants/swagger-constants';
import { SwaggerInitialization } from '~/libs/swagger-helper/types/swagger-initialization.type';
import {
  ControllerWrapper,
  ensureComponents,
  ExposedSchemaMap,
  getDocumentRouters,
  getRequestBody,
  getSchemaReference,
  getSchemas,
  NestContainerLike
} from './swagger-helper.utils';

type ScalarResponse = Response<unknown, { scalarNonce: string }>;

type ExpressNestApplication = NestExpressApplication & {
  container?: NestContainerLike;
};

export class SwaggerHelper {
  private readonly logger = new Logger(SwaggerHelper.name);
  private document!: OpenAPIObject;
  private readonly app: NestExpressApplication;
  private readonly appEnv: string;
  private readonly appPrefix: string;
  private readonly title: string;
  private readonly description: string;
  private readonly version: string;
  private readonly disablePrivateDocument: boolean;

  constructor(private readonly params: SwaggerInitialization) {
    const {
      app,
      appEnv,
      appPrefix = '',
      title,
      description,
      version,
      disablePrivateDocument
    } = this.params;
    this.app = app;
    this.appEnv = appEnv;
    this.appPrefix = appPrefix;
    this.title = title;
    this.description = description;
    this.version = version;
    this.disablePrivateDocument = disablePrivateDocument ?? false;
  }

  get publicDocumentPath(): string {
    return this.appPrefix ? `${this.appPrefix}/docs` : 'docs';
  }

  get secretDocumentPath(): string {
    return this.appPrefix ? `${this.appPrefix}/documents` : 'documents';
  }

  get publicDocumentJsonPath(): string {
    return this.appPrefix ? `${this.appPrefix}/docs-json` : 'docs-json';
  }

  get secretDocumentJsonPath(): string {
    return this.appPrefix
      ? `${this.appPrefix}/documents-json`
      : 'documents-json';
  }

  public buildDocuments(): void {
    this.buildPublicDocuments();
    this.logger.log(`Public document is ready at ${this.publicDocumentPath}`);

    if (!this.disablePrivateDocument) {
      this.buildPrivateDocuments();
      this.logger.log(
        `Private document is ready at ${this.secretDocumentPath}`
      );
    }
  }

  buildPublicDocuments(): void {
    this.registerDocument(
      this.publicDocumentPath,
      this.publicDocumentJsonPath,
      this.getPublicDocument()
    );
  }

  getPublicDocument(): OpenAPIObject {
    const publicDocument = SwaggerModule.createDocument(
      this.app,
      this.buildConfig().build()
    );
    this.mergeSecurityRequirements(publicDocument);
    const allSchemas = getSchemas(publicDocument);
    this.filterPublicDocuments(publicDocument);
    ensureComponents(publicDocument).schemas =
      this.getPublicSchema(publicDocument);
    this.getNestedPublicSchemas(publicDocument, allSchemas);

    return publicDocument;
  }

  buildPrivateDocuments(): void {
    this.document = SwaggerModule.createDocument(
      this.app,
      this.buildConfig().build()
    );
    this.mergeSecurityRequirements(this.document);
    this.addPermissionsExtension();
    this.registerDocument(
      this.secretDocumentPath,
      this.secretDocumentJsonPath,
      this.document
    );
  }

  private registerDocument(
    path: string,
    legacyJsonPath: string,
    document: OpenAPIObject
  ): void {
    const express = this.app.getHttpAdapter().getInstance() as Request['app'];
    const docsPath = `/${path}`;
    const jsonPath = `${docsPath}/openapi.json`;
    const sendJson = (_req: Request, res: Response): void => {
      res.json(document);
    };
    const docsPolicy = helmet.contentSecurityPolicy({
      directives: {
        scriptSrc: [
          (_req, res) => `'nonce-${(res as ScalarResponse).locals.scalarNonce}'`
        ],
        fontSrc: ["'self'", 'https://fonts.scalar.com', 'data:'],
        upgradeInsecureRequests: null
      }
    });

    express.get(jsonPath, sendJson);
    express.get(`/${legacyJsonPath}`, sendJson);
    express.get(
      docsPath,
      (_req: Request, res: ScalarResponse, next: NextFunction) => {
        res.locals.scalarNonce = randomBytes(16).toString('base64');
        next();
      },
      docsPolicy,
      (req: Request, res: ScalarResponse, next: NextFunction) => {
        const render = apiReference({
          ...this.params.scalarConfig,
          url: jsonPath,
          content: undefined,
          sources: undefined,
          bundle: false,
          withFastify: false,
          cdn: 'https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.86.1',
          nonce: res.locals.scalarNonce
        }) as RequestHandler;
        render(req, res, next);
      }
    );
  }

  addPermissionsExtension(): void {
    const properties = this.getRouterProperty();
    for (const property of properties) {
      const methodHandler = property.router.metatype.prototype[property.name];
      if (typeof methodHandler !== 'function') {
        continue;
      }
      const permissions = Reflect.getMetadata(
        SWAGGER_CONSTANTS.PERMISSIONS,
        methodHandler
      ) as string[] | undefined;
      if (permissions) {
        this.addPermissionToDocument(
          permissions,
          `${property.router.metatype.name}_${property.name}`
        );
      }
    }
  }

  private buildConfig(): DocumentBuilder {
    const config = new DocumentBuilder()
      .setTitle(this.title)
      .setDescription(this.description)
      .setVersion(this.version);
    this.configSecurity(config);
    if (this.params.securityRequirements) {
      for (const securityRequirement of this.params.securityRequirements) {
        config.addSecurityRequirements(
          securityRequirement.name,
          securityRequirement.requirements
        );
      }
    }

    return config;
  }

  private configSecurity(config: DocumentBuilder): void {
    if (this.params.addBearerAuth !== false) {
      config.addBearerAuth();
    }
    if (this.params.securities) {
      for (const security of this.params.securities) {
        config.addSecurity(security.name, security.options);
      }
    }
  }

  private mergeSecurityRequirements(document: OpenAPIObject): void {
    if (!this.params.mergeSecurityGroups?.length) {
      return;
    }

    const groups = this.params.mergeSecurityGroups.map(
      (group) => new Set(group)
    );
    const globalSecurityMap = this.getGlobalSecurityMap(document);

    for (const router of getDocumentRouters(document)) {
      const operation = router.action;
      if (!operation.security?.length) {
        continue;
      }

      for (const group of groups) {
        operation.security = this.mergeSecurityGroup(
          operation.security,
          group,
          globalSecurityMap
        );
      }
    }
  }

  private getGlobalSecurityMap(document: OpenAPIObject): Map<string, string[]> {
    const globalSecurityMap = new Map<string, string[]>();
    for (const requirement of document.security ?? []) {
      for (const [name, scopes] of Object.entries(requirement)) {
        globalSecurityMap.set(name, scopes);
      }
    }
    return globalSecurityMap;
  }

  private mergeSecurityGroup(
    requirements: SecurityRequirementObject[],
    group: ReadonlySet<string>,
    globalSecurityMap: ReadonlyMap<string, string[]>
  ): SecurityRequirementObject[] {
    const merged: SecurityRequirementObject = {};
    const rest: SecurityRequirementObject[] = [];
    for (const requirement of requirements) {
      const keys = Object.keys(requirement);
      const [key] = keys;
      if (keys.length === 1 && key && group.has(key)) {
        merged[key] = requirement[key] ?? [];
      } else {
        rest.push(requirement);
      }
    }
    if (!Object.keys(merged).length) {
      return requirements;
    }
    for (const name of group) {
      if (!(name in merged)) {
        merged[name] = globalSecurityMap.get(name) ?? [];
      }
    }
    return [merged, ...rest];
  }

  private getPublicSchema(publicDocument: OpenAPIObject): ExposedSchemaMap {
    const schemas: ExposedSchemaMap = {};
    for (const [key, schema] of Object.entries(getSchemas(publicDocument))) {
      if (schema && this.checkDocumentUseSchema(publicDocument, key)) {
        schemas[key] = schema;
      }
    }

    return schemas;
  }

  private getNestedPublicSchemas(
    publicDocument: OpenAPIObject,
    allSchemas: ExposedSchemaMap
  ): void {
    const nestedSchemas: ExposedSchemaMap = {};
    for (const schema of Object.values(getSchemas(publicDocument))) {
      if ('$ref' in schema) {
        continue;
      }
      for (const propertySchema of Object.values(schema.properties ?? {})) {
        const schemaName = this.getSchemaNameFromSchemaObject(propertySchema);
        if (
          schemaName &&
          !getSchemas(publicDocument)[schemaName] &&
          allSchemas[schemaName]
        ) {
          nestedSchemas[schemaName] = allSchemas[schemaName];
        }
      }
    }

    if (Object.keys(nestedSchemas).length) {
      ensureComponents(publicDocument).schemas = {
        ...getSchemas(publicDocument),
        ...nestedSchemas
      };
      this.getNestedPublicSchemas(publicDocument, allSchemas);
    }
  }

  private getSchemaNameFromSchemaObject(
    schema: SchemaObject | ReferenceObject
  ): string | undefined {
    const ref = getSchemaReference(schema);
    return ref?.split('/').pop();
  }

  private checkDocumentUseSchema(
    publicDocument: OpenAPIObject,
    schemaName: string
  ): boolean {
    for (const router of getDocumentRouters(publicDocument)) {
      const requestBody = getRequestBody(router.action);
      for (const mediaType of Object.values(requestBody?.content ?? {})) {
        const ref = getSchemaReference(mediaType.schema);
        if (ref?.endsWith(`/${schemaName}`)) {
          return true;
        }
      }

      for (const response of Object.values(router.action.responses ?? {})) {
        if (!response || '$ref' in response) {
          continue;
        }
        const ref = getSchemaReference(
          response.content?.['application/json']?.schema
        );
        if (ref?.endsWith(`/${schemaName}`)) {
          return true;
        }
      }
    }

    return false;
  }

  private filterPublicDocuments(publicDocument: OpenAPIObject): void {
    const paths: OpenAPIObject['paths'] = {};
    for (const operationId of this.getPublicOperationIds()) {
      for (const router of getDocumentRouters(publicDocument)) {
        if (router.action.operationId !== operationId) {
          continue;
        }
        if (!Object.hasOwn(paths, router.path)) {
          paths[router.path] = {};
        }
        const pathItem = paths[router.path];
        const originalPathItem = publicDocument.paths[router.path];
        if (pathItem && originalPathItem) {
          pathItem[router.method] = originalPathItem[router.method];
        }
      }
    }
    publicDocument.paths = paths;
  }

  private getPublicOperationIds(): string[] {
    const operationIds: string[] = [];
    for (const property of this.getRouterProperty()) {
      const methodHandler = property.router.metatype.prototype[property.name];
      if (typeof methodHandler !== 'function') {
        continue;
      }
      const isPublicAPI = Reflect.getMetadata(
        SWAGGER_CONSTANTS.PUBLIC_API,
        methodHandler
      ) as boolean | undefined;
      if (isPublicAPI) {
        operationIds.push(`${property.router.metatype.name}_${property.name}`);
      }
    }
    return operationIds;
  }

  private getRouterProperty(): { name: string; router: ControllerWrapper }[] {
    const container = (this.app as ExpressNestApplication).container;
    if (!container) {
      return [];
    }

    const properties: { name: string; router: ControllerWrapper }[] = [];
    for (const module of container.getModules().values()) {
      for (const router of module.controllers.values()) {
        for (const property of Object.getOwnPropertyNames(
          router.metatype.prototype
        )) {
          properties.push({ name: property, router });
        }
      }
    }

    return properties;
  }

  private addPermissionToDocument(
    permissions: string[],
    operationId: string
  ): void {
    for (const router of getDocumentRouters(this.document)) {
      if (router.action.operationId === operationId) {
        router.action['x-permissions'] = [
          ...(router.action['x-permissions'] ?? []),
          ...permissions
        ];
      }
    }
  }
}
