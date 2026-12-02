import {
  OpenAPIObject,
  OperationObject,
  ParameterObject,
  PathItemObject,
  ReferenceObject,
  RequestBodyObject,
  SchemaObject,
  ServerObject
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';

export type HttpOperationMethod =
  | 'get'
  | 'put'
  | 'post'
  | 'delete'
  | 'options'
  | 'head'
  | 'patch'
  | 'trace';

export type OperationWithPermissions = OperationObject & {
  'x-permissions'?: string[];
};

export type DocumentRouter = {
  path: string;
  method: HttpOperationMethod;
  action: OperationWithPermissions;
};

export type ControllerWrapper = {
  metatype: {
    name: string;
    prototype: Record<string, unknown>;
  };
};

export type NestModuleLike = {
  controllers: Map<unknown, ControllerWrapper>;
};

export type NestContainerLike = {
  getModules(): Map<unknown, NestModuleLike>;
};

export type ExposedSchemaMap = Record<string, SchemaObject | ReferenceObject>;

export const ensureComponents = (
  document: OpenAPIObject
): NonNullable<OpenAPIObject['components']> => {
  document.components ??= {};

  return document.components;
};

export const getSchemas = (document: OpenAPIObject): ExposedSchemaMap =>
  ensureComponents(document).schemas ?? {};

export const getOperationMethods = (
  pathItem: PathItemObject
): HttpOperationMethod[] => {
  const methods: HttpOperationMethod[] = [
    'get',
    'put',
    'post',
    'delete',
    'options',
    'head',
    'patch',
    'trace'
  ];

  return methods.filter((method) => isOperationObject(pathItem[method]));
};

export const getDocumentRouters = (
  document: OpenAPIObject
): DocumentRouter[] => {
  const routers: DocumentRouter[] = [];
  for (const [path, pathItem] of Object.entries(document.paths)) {
    for (const method of getOperationMethods(pathItem)) {
      const action = pathItem[method];
      if (isOperationObject(action)) {
        routers.push({ path, method, action });
      }
    }
  }

  return routers;
};

export const getRequestBody = (
  operation: OperationObject
): RequestBodyObject | undefined => {
  const requestBody = operation.requestBody;
  if (!requestBody || '$ref' in requestBody) {
    return undefined;
  }

  return requestBody;
};

export const getSchemaReferences = (
  schema?: SchemaObject | ReferenceObject
): string[] => {
  if (!schema) return [];
  if ('$ref' in schema) return [schema.$ref];

  return [
    ...getSchemaReferences(schema.items),
    ...(schema.allOf ?? []).flatMap(getSchemaReferences),
    ...(schema.anyOf ?? []).flatMap(getSchemaReferences),
    ...(schema.oneOf ?? []).flatMap(getSchemaReferences),
    ...Object.values(schema.properties ?? {}).flatMap(getSchemaReferences)
  ];
};

const isOperationObject = (
  value:
    | string
    | OperationObject
    | ServerObject[]
    | (ReferenceObject | ParameterObject)[]
    | undefined
): value is OperationWithPermissions => {
  return typeof value === 'object' && value !== null && 'responses' in value;
};
