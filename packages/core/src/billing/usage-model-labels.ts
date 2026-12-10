import type {
  ModelCatalogEntry,
  RpcOutput,
  UsageBreakdown,
  UsageBreakdownBot,
} from "@paibot/contracts";
import { BILLING_CURRENCY } from "@paibot/contracts";
import { canonicalPiProviderId } from "@paibot/contracts/model-provider";

type ModelIdentity = UsageBreakdown["modelOptions"][number];
type CatalogName = Pick<ModelCatalogEntry, "provider" | "id" | "label" | "providerName">;

export const usageModelKey = ({ provider, model }: ModelIdentity) =>
  JSON.stringify([provider, model]);

export function usageModelCatalog(
  chat: readonly CatalogName[] | undefined,
  media: RpcOutput<"models/media"> | undefined,
): CatalogName[] {
  // Image and video models have their own catalog.
  return [
    ...(chat ?? []),
    ...(media ? [...media.image.options, ...media.video.options] : []).map((option) => ({
      provider: option.provider,
      id: option.modelId,
      label: option.label,
    })),
  ];
}

export function usageHistoryBars<Point extends { totalTokens: number | null }>(
  points: readonly Point[],
) {
  const maximum = points.reduce((max, point) => Math.max(max, point.totalTokens ?? 0), 1);
  return points.map((point) => {
    const tokens = point.totalTokens;
    return {
      ...point,
      unknownTokens: tokens == null,
      barHeight:
        tokens == null ? 100 : tokens === 0 ? 0 : Math.max(4, Math.round((tokens / maximum) * 100)),
    };
  });
}

/** PaiBot: below half a micro-unit, the precision credits are charged at, a share is nothing. */
const NOTHING = 0.0000005;

export function usageFormatters(
  locale: string,
  overTimeUnit: UsageBreakdown["overTimeUnit"],
  /** PaiBot: the server bills model use with credits (`creditBilling` of the usage reply). */
  creditBilling = false,
) {
  const counts = new Intl.NumberFormat(locale);
  const usd = new Intl.NumberFormat(locale, { style: "currency", currency: "USD" });
  // PaiBot: credits are charged in the billing currency, so their share is shown in it.
  const credits = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: BILLING_CURRENCY.toUpperCase(),
  });
  const amount = (format: Intl.NumberFormat, value: number) =>
    value > 0 && value < 0.01 ? `<${format.format(0.01)}` : format.format(value);
  const dates = new Intl.DateTimeFormat(
    locale,
    overTimeUnit === "month"
      ? { month: "short", year: "numeric", timeZone: "UTC" }
      : { month: "short", day: "numeric", timeZone: "UTC" },
  );
  return {
    count: (value: number | null | undefined) => (value == null ? "—" : counts.format(value)),
    /**
     * PaiBot: the credit-paid share in the billing currency, the rest (a member's own key, priced
     * from the provider's list) in US dollars, "<0,01 € + 0,02 $" when a cost has both.
     */
    cost: (value: number | null | undefined, creditCost?: number | null) => {
      if (value == null) return "—";
      const credit = Math.min(Math.max(creditCost ?? 0, 0), value);
      const list = value - credit;
      const parts = [
        ...(credit >= NOTHING ? [amount(credits, credit)] : []),
        ...(list >= NOTHING ? [amount(usd, list)] : []),
      ];
      if (parts.length) return parts.join(" + ");
      if (value > 0) return amount(credit >= list ? credits : usd, value);
      return (creditBilling ? credits : usd).format(0);
    },
    date: (value: string) => dates.format(new Date(`${value}T00:00:00Z`)),
  };
}

export function usageBotLabel(
  bot: Pick<UsageBreakdownBot, "name" | "deleted">,
  deletedBot: string,
  deletedName: (name: string) => string,
): string {
  if (!bot.name) return deletedBot;
  return bot.deleted ? deletedName(bot.name) : bot.name;
}

export function usageModelLabels(
  models: ModelIdentity[],
  catalog: readonly CatalogName[],
  fallbackLabel: string,
) {
  const catalogModels = new Map<string, CatalogName>();
  const providerNames = new Map<string, string>();
  for (const entry of catalog) {
    const provider = canonicalPiProviderId(entry.provider);
    const key = usageModelKey({ provider, model: entry.id });
    if (!catalogModels.has(key)) catalogModels.set(key, entry);
    if (entry.providerName && !providerNames.has(provider)) {
      providerNames.set(provider, entry.providerName);
    }
  }
  const labelsFor = ({ provider, model }: ModelIdentity) => {
    const canonical = canonicalPiProviderId(provider);
    const entry = catalogModels.get(usageModelKey({ provider: canonical, model }));
    return {
      modelLabel: entry?.label ?? fallbackLabel,
      providerLabel: entry?.providerName ?? providerNames.get(canonical),
    };
  };
  const names = models.map((model) => ({ key: usageModelKey(model), ...labelsFor(model) }));
  const labelCounts = new Map<string, number>();
  for (const model of names) {
    labelCounts.set(model.modelLabel, (labelCounts.get(model.modelLabel) ?? 0) + 1);
  }
  const candidates = names.map((model) => {
    const sharedName = (labelCounts.get(model.modelLabel) ?? 0) > 1;
    return {
      key: model.key,
      label:
        sharedName && model.providerLabel
          ? `${model.modelLabel} (${model.providerLabel})`
          : model.modelLabel,
      providerLabel: sharedName ? undefined : model.providerLabel,
    };
  });
  const needsReferences = new Set(candidates.map((model) => model.label)).size < candidates.length;
  const references = new Map(
    candidates
      .map((model) => model.key)
      .sort()
      .map((key, index) => [key, index + 1]),
  );
  const options = candidates.map((model) => ({
    ...model,
    label: needsReferences ? `${references.get(model.key)}. ${model.label}` : model.label,
  }));
  return { options, byKey: new Map(options.map((model) => [model.key, model])), labelsFor };
}
