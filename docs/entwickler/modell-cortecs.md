<!-- PaiBot: own page. -->

# Model provider Cortecs: developer notes

Code: `packages/adapters/src/providers/model/cortecs/`. Registered next to the pi-ai providers by
`paibotModels()` in `packages/adapters/src/runtime/pi/models/pi-registry.ts`; PaiBot's extra
knowledge lives in the `cortecs` entry of `packages/adapters/src/models/model-provider-registry.ts`.

## Purpose and decision

Cortecs is a European router with an OpenAI-compatible Chat Completions API
(`https://api.cortecs.ai/v1`). pi-ai does not ship it, so PaiBot registers it itself with
`createProvider` and `models.setProvider`, the same way as the local provider. It is a built-in
provider rather than an OpenAI-compatible endpoint so that operators can offer its models through
`MODEL_CREDIT_OFFERINGS` with its own key check, cost reading and model list. Since the base update of
10.12.2026, credit offerings also accept keyed HTTPS `openai-compatible` connections; private or
keyless endpoints stay refused.

## Structure

| File                                          | Role                                                                          |
| --------------------------------------------- | ----------------------------------------------------------------------------- |
| `provider.ts`                                 | provider definition, bundled models, request body hook                        |
| `routing.ts`                                  | Cortecs routing fields (`allow_zero_data_retention`, `enable_model_fallback`) |
| `model-list.ts`                               | Zod schema for the public model list                                          |
| `models.json`                                 | generated list of models with tool support                                    |
| `packages/adapters/scripts/cortecs-models.ts` | generator; `--check` compares with the live list                              |

## Interfaces

- Key: only a stored connection (`api_key`); no environment variable.
- Key check: `GET /v1/manage/api-keys`. 403 (normal key) is accepted; 401 and 200 (management
  key, too many rights) are rejected; network errors never block.
- Every request sends `x-cortecs-cost-unit: USD` and `enable_model_fallback: false`; the body hook
  drops `fallbacks` and unknown routing fields and throws on a non-object body.
- Zero data retention maps to `allow_zero_data_retention: true`, never to `provider.zdr`.
- Cost: `usage.cost_details.total_cost_excl_tax` (with routing fee), else `usage.cost`. A reported
  cost more than 1000 times above the catalog maximum for the call is dropped and the estimate is
  used instead.
- Credits: only through approved offerings (`noLegacyCredits`). No usage lookup exists, so
  unknown usage stays reserved.

## Security

Fixed host, key check with `redirect: "error"`, live probe pinned to the bundled base URL, model
list validated with Zod. When "Allow overwrite" is off in the Cortecs project, Cortecs ignores
the per-request fields and the project settings apply.

## Tests

`provider.test.ts`, `credits.test.ts`, `security.test.ts` in the provider folder, the generator
test in `packages/adapters/scripts/`, plus the cases in `data-retention.test.ts`,
`model-provider-conformance.test.ts`, `funding.test.ts` and `ai-consent.test.ts`.

## Operator only

`PAIBOT_OPERATOR_ONLY_PROVIDERS` (comma-separated provider ids, API and worker) reserves a
provider for the credit offerings. The deployment uses it for Cortecs. Unset or blank changes
nothing.

Decision: `PAIBOT_MODEL_PROVIDER_ALLOWLIST` could not be used, because it also filters the credit
offerings. The operator who may connect a reserved provider is a server admin
(`PAIBOT_ADMIN_EMAILS`, verified email, `isAdmin` in `apps/api/src/auth/admins.ts`) or the owner
of a connection an offering's `connectionId` points at. Admins solve the first connection, whose id
exists only after it is saved; no second list of emails is needed. At run time only the
connections the offerings name count, so the worker needs no account lookup.

| Where | File | Rule |
| --- | --- | --- |
| Core | `packages/adapters/src/models/operator-model-providers.ts` | list, `personalModelConnectionUsable`, `usablePersonalConnectionFilter`, `OperatorOnlyModelProviderError` (code `model_provider_operator_only`) |
| Connect | `apps/api/src/models/operator-model-providers.ts`, called in `prepareModelCredential`, `verifyModelConnection`, `probeCatalog`, `probeOpenAiCompatible`, `beginOAuth` | refused before the key is stored or the provider is contacted |
| OpenAI-compatible endpoints | `operatorOnlyModelHosts`, `modelEndpointOperatorOnly` (core); `assertMayUseModelEndpoint` (API) in `probeOpenAiCompatible`, `verifyModelConnection` (submitted and kept address), `prepareModelCredential`; at run time `storedModelRunFields` in `run-model.ts` and `hasReadyModelCredential` | a server URL on a reserved provider's host or a subdomain is refused for non-operators and never runs. Hosts come from the registry's base URLs (`catalogProviderBaseUrls` in `pi-models.ts`, plus `CORTECS_BASE_URL`); comparison is lowercase, without trailing dot and port; templated URLs are skipped; no DNS lookup |
| Organization connections | `apps/api/src/routes/organization-model-connections.ts` (create), `resolveOrganizationModelKey` in `run-model.ts` | always refused |
| Model list | `catalogForSpace` in `apps/api/src/routes/context.ts`; web: `ModelSettingsOverlay.tsx`, `use-onboarding-model.ts` | the provider's own entries are removed for non-operators; entries with `creditOfferingId` stay; the web pickers offer no provider that has only credit entries |
| Selection | `findConnectedModelCredential`, `modelCredentialAuthKindsForSpace`, `hasHostedModelCredits` (`model-selection.ts`), `listModelCredentials` (`runnable`) | a member's connection counts as absent, so credits fund the call |
| Run | `resolveModelKey` in `run-model.ts` (connection set to none), second gate in `resolveModelKeyMaterial` | the member's key is never loaded or sent |
| Other users of connections | agent import (`hasModelConnection`, `connectedProviders`), saved catalog selections (`savedCatalogSelections` in `pi-live-catalog.ts`), team-chat judge, media sources, voice key (`packages/adapters/src/voice/voice-model-connection.ts`), voice catalog (`apps/api/src/calls/voice-model-connection.ts`), image admission, plan limits | the same rule |

A member's old connection stays in `models.credentials` so it can be removed.

Tests: `packages/adapters/src/models/operator-model-providers.test.ts`,
`packages/adapters/src/model-credits/operator-only-funding.test.ts`,
`apps/api/src/models/operator-model-providers.test.ts`, one case each in
`ModelSettingsOverlay.test.tsx` and `Onboarding.test.tsx`.

Limits: an operator with several connections to a reserved provider can only run the ones an
offering names; the mobile app still lists the provider, the server refuses the key there. An
admin may save an OpenAI-compatible connection to a reserved host, but it does not run either
(the worker has no admin list; credits never use custom endpoints). The host check covers the
registry's own hosts only: another domain that forwards to the provider (a proxy or a CNAME the
operator does not know) is not detected, because nothing is resolved.

### Provider name for members

`MODEL_CREDIT_PROVIDER_LABEL` (API; Compose passes it to API and worker) names the provider of
every credit offering and every reserved provider for non-operators, for example "PaiBot Router".
Unset or blank changes nothing.

| Where | File | Rule |
| --- | --- | --- |
| Core | `packages/adapters/src/model-credits/provider-label.ts` | `modelCreditProviderLabel` (setting, spaces collapsed, at most 64 characters), `modelCreditProviderLabelApplies` (`creditOfferingId` or reserved provider), `withModelCreditProviderLabel` (sets `providerName`, replaces the provider's name in `billing` but never inside a host or address such as `api.cortecs.ai`, `https://…` or `…@cortecs.ai`, and drops `authHint` and `oauthLabel`, because members never enter a key or sign in for these models) |
| API | `labelCreditModelProviders` in `apps/api/src/models/operator-model-providers.ts`, called at the end of `catalogForSpace` | operators (`maintainsOperatorModelConnections`) keep the real name; the account lookup runs only when the label is set and an entry needs it |

Decision: the name is set once on the server, in the model list every app reads, so web, desktop
and mobile need no rule of their own. The provider id stays, because requests and saved choices
use it. The data-sharing consent (`aiRecipient` in `packages/adapters/src/models/ai-consent.ts`)
is not renamed: it tells the member who receives the conversation.

Tests: `packages/adapters/src/model-credits/provider-label.test.ts`,
`apps/api/src/models/credit-provider-label.test.ts`.

## Known limits

- Not yet checked against the live service with a key (chat, key check, cost header).
- No switch for "EU providers only" yet; no check that the answering model (`x-cortecs-model`)
  equals the requested one.
- Bundled prices are Cortecs minimums; the real cost comes from the response.
