<script setup lang="ts">
import type { BannerPosition, BannerRule } from "vitepress-plugin-banner";
import {
  computed,
  h,
  inject,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
} from "vue";

import {
  defaultRule,
  formatBannerConfig,
  formatBannerDom,
  highlightJson,
  playgroundError,
  playgroundKey,
} from "./playground";
import PlaygroundCode from "./playground-code.vue";

const state = inject(playgroundKey);
if (!state) throw new Error("Banner playground must be rendered inside the site layout.");
const { config } = state;
const rule = reactive(defaultRule());
const enabled = ref(true);
const includeLink = ref(true);
const linkText = ref("Read the guide");
const linkHref = ref("/guide/getting-started");
const icon = ref("");
const customCss = ref("");
const cssPlaceholder = `.VPBanner {
  --vp-banner-background: var(--vp-c-brand-soft);
  --vp-banner-text: var(--vp-c-text-1);
  --vp-banner-label: var(--vp-c-brand-1);
}

.VPBanner > .content[data-banner-id] {
  padding-block: 1rem;
}`;
const CustomStyles = () => h("style", customCss.value);
const error = ref("");
const element = ref<HTMLElement>();
const bannerPresent = ref(true);
const bannerDom = ref("");
const formSnapshot = computed(() =>
  JSON.stringify({
    rule,
    enabled: enabled.value,
    includeLink: includeLink.value,
    linkText: linkText.value,
    linkHref: linkHref.value,
    icon: icon.value,
    customCss: customCss.value,
  }),
);
const defaultsSnapshot = formSnapshot.value;
const unchanged = computed(() => formSnapshot.value === defaultsSnapshot);
let observer: MutationObserver | undefined;

onMounted(() => {
  const layout = element.value?.closest(".Layout");
  if (!layout) throw new Error("Banner playground must be mounted inside the site layout.");
  const updateBanner = () => {
    const id = config.value === false ? undefined : config.value.rules[0]?.id;
    const content = [...layout.querySelectorAll(".VPBanner [data-banner-id]")].find(
      (banner) => banner.getAttribute("data-banner-id") === id,
    );
    const banner = content?.closest(".VPBanner");
    bannerPresent.value = Boolean(banner);
    bannerDom.value = banner ? formatBannerDom(banner) : "";
  };
  observer = new MutationObserver(updateBanner);
  observer.observe(layout, {
    childList: true,
    subtree: true,
    attributes: true,
    characterData: true,
  });
  updateBanner();
});
onBeforeUnmount(() => observer?.disconnect());

const positions: BannerPosition[] = [
  "page-top",
  "page-bottom",
  "nav-top",
  "nav-bottom",
  "content-top",
  "content-bottom",
];
const colors: NonNullable<BannerRule["color"]>[] = [
  "default",
  "brand",
  "note",
  "tip",
  "important",
  "warning",
  "caution",
  "success",
  "danger",
  "information",
  "vendor",
];
const exported = computed<{ banner: false | { rules: BannerRule[] } }>(() => ({
  banner: enabled.value
    ? {
        rules: [
          {
            ...rule,
            link: includeLink.value ? { text: linkText.value, href: linkHref.value } : undefined,
            icon: icon.value || false,
          },
        ],
      }
    : false,
}));
const snippet = computed(() => formatBannerConfig(exported.value.banner));
const highlightedSnippet = computed(() => highlightJson(snippet.value));

watch(
  exported,
  (value) => {
    error.value = value.banner === false ? "" : playgroundError(value.banner.rules[0]);
    if (!error.value) config.value = value.banner;
  },
  { immediate: true, deep: true },
);

async function showAgain() {
  try {
    const previous = config.value;
    if (previous !== false) {
      const key = `vitepress-plugin-banner:dismissed:${encodeURIComponent(previous.rules[0].id)}`;
      for (const storage of [localStorage, sessionStorage]) {
        storage.removeItem(key);
      }
    }
    // Unmount only the banner, not this page and its editor state.
    config.value = false;
    await nextTick();
    config.value = previous;
  } catch (error_) {
    error.value = `Unable to clear dismissal storage: ${String(error_)}`;
  }
}

async function reset() {
  Object.assign(rule, defaultRule());
  enabled.value = true;
  includeLink.value = true;
  linkText.value = "Read the guide";
  linkHref.value = "/guide/getting-started";
  icon.value = "";
  customCss.value = "";
  await nextTick();
  await showAgain();
}
</script>

<template>
  <div ref="element" class="banner-playground">
    <CustomStyles />
    <p>
      The preview is the real banner on this page. Content-bottom appears below the editor;
      page-bottom stays at the viewport edge. Use the site appearance toggle to compare light and
      dark.
    </p>
    <div class="playground-actions">
      <button type="button" :disabled="bannerPresent" @click="showAgain">Show again</button>
      <button type="button" :disabled="unchanged" @click="reset">Reset defaults</button>
    </div>
    <details class="custom-block details">
      <summary>Configuration</summary>
      <p>
        Copy this property into <code>themeConfig</code> in your VitePress configuration. Give each
        real announcement its own ID; dismissal is stored per ID.
      </p>
      <div class="language-json">
        <button
          type="button"
          class="copy"
          aria-label="Copy code"
          title="Copy code"
          data-copied="Copied"
        ></button>
        <span class="lang">json</span>
        <pre
          tabindex="0"
        ><code><span v-for="(token, index) in highlightedSnippet" :key="index" :class="token.kind ? `json-${token.kind}` : undefined">{{ token.text }}</span></code></pre>
      </div>
    </details>
    <p v-if="error" role="alert">{{ error }} The preview retains the last valid configuration.</p>
    <form class="playground-fields" @submit.prevent>
      <fieldset>
        <legend>Display</legend>
        <label
          >ID<input
            v-model="rule.id"
            type="text"
            required
            pattern=".*\S.*"
            title="Enter an ID containing at least one non-whitespace character."
            aria-describedby="playground-id-hint"
        /></label>
        <small id="playground-id-hint">
          Required, non-blank, and unique within your rules. Dismissal is stored per ID.
        </small>
        <label class="checkbox"><input v-model="enabled" type="checkbox" /> Show banner</label>
        <label class="checkbox"
          ><input v-model="rule.dismissible" type="checkbox" /> Dismissible</label
        >
        <template v-if="rule.dismissible">
          <label
            >Storage<select v-model="rule.dismissalStorage">
              <option>session</option>
              <option>local</option>
            </select></label
          >
          <label>Dismiss label<input v-model="rule.dismissLabel" type="text" required /></label>
        </template>
        <label
          >Position<select v-model="rule.position">
            <option v-for="position in positions" :key="position">{{ position }}</option>
          </select></label
        >
        <label
          >Color<select v-model="rule.color">
            <option v-for="color in colors" :key="color">{{ color }}</option>
          </select></label
        >
        <label
          >Variant<select v-model="rule.variant">
            <option>soft</option>
            <option>solid</option>
          </select></label
        >
        <label
          >Announcement role<select v-model="rule.role">
            <option :value="false">None (persistent content)</option>
            <option value="status">Status (polite)</option>
            <option value="alert">Alert (urgent)</option>
          </select></label
        >
      </fieldset>
      <fieldset>
        <legend>Content</legend>
        <label>Label<input v-model="rule.label" type="text" /></label>
        <label>Message<textarea v-model="rule.message" rows="3" required /></label>
        <label
          >Icon<input
            v-model="icon"
            type="text"
            placeholder="simple-icons:github or /icons/notice.svg"
        /></label>
        <label class="checkbox"><input v-model="includeLink" type="checkbox" /> Include link</label>
        <template v-if="includeLink">
          <label>Link text<input v-model="linkText" type="text" required /></label>
          <label>Link destination<input v-model="linkHref" type="text" required /></label>
        </template>
      </fieldset>
      <details class="custom-block details playground-advanced">
        <summary>Advanced</summary>
        <div class="playground-advanced-areas">
          <div class="playground-css-editor">
            <PlaygroundCode
              v-model="customCss"
              language="css"
              label="Custom CSS"
              copy-label="Copy CSS"
              :placeholder="cssPlaceholder"
              describedby="playground-css-hint"
            />
            <small id="playground-css-hint">
              <code>--vp-banner-background</code>, <code>--vp-banner-text</code>, and
              <code>--vp-banner-label</code> CSS vars are provided by the plugin. Copy your CSS into
              your theme stylesheet, not <code>themeConfig</code>.
            </small>
          </div>
          <section class="playground-dom" aria-label="DOM structure">
            <PlaygroundCode
              :model-value="bannerDom"
              language="html"
              label="DOM structure"
              copy-label="Copy DOM structure"
              describedby="playground-dom-hint"
              placeholder="No banner is currently rendered. Enable it or use Show again to inspect it."
              readonly
            />
            <small id="playground-dom-hint">
              The rendered banner HTML, without Vue comments.
            </small>
          </section>
        </div>
      </details>
    </form>
  </div>
</template>
