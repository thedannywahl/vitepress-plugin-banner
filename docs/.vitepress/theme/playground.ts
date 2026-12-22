import type { BannerConfig, BannerRule } from "vitepress-plugin-banner";
import type { InjectionKey, Ref } from "vue";

export interface PlaygroundState {
  config: Ref<BannerConfig | false>;
}

export const playgroundKey: InjectionKey<PlaygroundState> = Symbol("banner-playground");

const jsonToken =
  /"(?:\\.|[^"\\])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b/gu;
const jsonProperty = /^\s*:/u;

export function highlightJson(json: string): { text: string; kind: string }[] {
  const tokens: { text: string; kind: string }[] = [];
  let end = 0;
  for (const match of json.matchAll(jsonToken)) {
    if (match.index > end) tokens.push({ text: json.slice(end, match.index), kind: "" });
    const [text] = match;
    end = match.index + text.length;
    const kind = text.startsWith('"')
      ? jsonProperty.test(json.slice(end))
        ? "key"
        : "string"
      : "literal";
    tokens.push({ text, kind });
  }
  if (end < json.length) tokens.push({ text: json.slice(end), kind: "" });
  return tokens;
}

const iconName = /^[a-z0-9]+(?:-[a-z0-9]+)*:[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const whitespaceOrBackslash = /[\s\\]/u;

function validUrl(value: string, image = false): boolean {
  if (
    !value ||
    value.startsWith("//") ||
    whitespaceOrBackslash.test(value) ||
    value.split("").some((char) => char.codePointAt(0)! < 32 || char.codePointAt(0) === 127) ||
    !URL.canParse(value, "https://banner.invalid")
  ) {
    return false;
  }
  const { protocol } = new URL(value, "https://banner.invalid");
  return (image ? ["http:", "https:"] : ["http:", "https:", "mailto:"]).includes(protocol);
}

export function playgroundError(rule: BannerRule): string {
  if (!rule.message.trim()) return "Enter a message to update the preview.";
  if (!rule.dismissLabel?.trim()) return "Enter an accessible dismiss label.";
  if (rule.link && (!rule.link.text.trim() || !validUrl(rule.link.href))) {
    return "Enter link text and a relative, HTTP(S), or mailto destination. Encode spaces as %20.";
  }
  if (typeof rule.icon === "string" && !iconName.test(rule.icon) && !validUrl(rule.icon, true)) {
    return "Use an image path, HTTP(S) image URL, or an installed VitePress icon name.";
  }
  return "";
}

export function defaultRule(): BannerRule {
  return {
    id: "playground",
    label: "Announcement",
    message: "Your next announcement starts here.",
    color: "brand",
    variant: "soft",
    position: "nav-bottom",
    role: false,
    dismissible: false,
    dismissalStorage: "session",
    dismissLabel: "Dismiss announcement",
    link: { text: "Read the guide", href: "/guide/getting-started" },
  };
}
