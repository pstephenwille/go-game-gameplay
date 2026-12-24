import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { Ajv2020, type ValidateFunction } from "ajv/dist/2020.js";
import ajvFormats from "ajv-formats";
import { parse } from "yaml";

interface Reference {
  $ref: string;
}

interface MediaType {
  schema: Reference;
}

interface ContractResponse {
  content?: Record<string, MediaType>;
}

export type ContractMethod = "get" | "post" | "put" | "delete";

type ContractPath = Partial<
  Record<
    ContractMethod,
    { responses: Record<string, ContractResponse | Reference> }
  >
>;

interface Contract {
  paths: Record<string, ContractPath>;
  components: { responses: Record<string, ContractResponse> };
}

const domainPackage = dirname(
  createRequire(import.meta.url).resolve(
    "@pstephenwille/go-game-domain/package.json",
  ),
);
const contractsDirectory = join(domainPackage, "contracts");
const contractDirectory = join(contractsDirectory, "gameplay");
const contract: Contract = parse(
  readFileSync(join(contractDirectory, "openapi.yaml"), "utf8"),
);
const CONTRACTS_BASE = "https://contracts.example/";
const SCHEMA_BASE = `${CONTRACTS_BASE}gameplay/`;
const PLAYERS_SCHEMA_BASE = `${CONTRACTS_BASE}players/`;
const validators = loadSchemas();

function loadSchemas(): Ajv2020 {
  const ajv = new Ajv2020({ allErrors: true });
  ajvFormats.default(ajv);
  for (const context of ["gameplay", "players"]) {
    const schemaDirectory = join(contractsDirectory, context, "schemas");
    for (const file of readdirSync(schemaDirectory)) {
      const schema = readFileSync(join(schemaDirectory, file), "utf8");
      ajv.addSchema(
        JSON.parse(schema),
        `${CONTRACTS_BASE}${context}/schemas/${file}`,
      );
    }
  }
  return ajv;
}

function schemaUrl(reference: string): string {
  return new URL(reference, SCHEMA_BASE).href;
}

function schemaValidator(reference: string): ValidateFunction {
  const validate = validators.getSchema(schemaUrl(reference));
  if (!validate) throw new Error(`The contract has no schema ${reference}`);
  return validate;
}

function contractResponse(
  method: ContractMethod,
  path: string,
  status: number,
): ContractResponse {
  const response = contract.paths[path]?.[method]?.responses[status];
  if (!response) {
    throw new Error(
      `The contract has no ${status} response to ${method} ${path}`,
    );
  }
  if (!("$ref" in response)) return response;
  const name = response.$ref.split("/").at(-1) ?? "";
  return contract.components.responses[name];
}

export function eventProblems(event: { type: string }): string {
  const { channels } = parse(
    readFileSync(join(contractDirectory, "asyncapi.yaml"), "utf8"),
  );
  const { payload } = channels.game.messages[event.type];
  const schemaId = new URL(`./${event.type}`, SCHEMA_BASE).href;
  const validate =
    validators.getSchema(schemaId) ??
    validators.compile({ ...payload, $id: schemaId });
  return validate(event) ? "" : validators.errorsText(validate.errors);
}

export function schemaProblems(name: string, value: unknown): string {
  const validate = schemaValidator(`./schemas/${name}.schema.json`);
  return validate(value) ? "" : validators.errorsText(validate.errors);
}

export function playersEventProblems(name: string, event: object): string {
  const validate = schemaValidator(
    `${PLAYERS_SCHEMA_BASE}schemas/${name}.schema.json`,
  );
  return validate(event) ? "" : validators.errorsText(validate.errors);
}

export async function assertMatchesContract(
  method: ContractMethod,
  path: string,
  response: Response,
): Promise<void> {
  const { content } = contractResponse(method, path, response.status);
  if (!content) return;
  const mediaType = response.headers.get("content-type")?.split(";")[0] ?? "";
  if (!content[mediaType]) {
    throw new Error(`The contract does not allow the media type ${mediaType}`);
  }
  const validate = schemaValidator(content[mediaType].schema.$ref);
  if (!validate(await response.clone().json())) {
    throw new Error(
      `The body breaks the contract: ${validators.errorsText(validate.errors)}`,
    );
  }
}
