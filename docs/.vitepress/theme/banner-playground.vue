<script setup lang="ts">
import type { BannerPosition, BannerRule } from "vitepress-plugin-banner";
import { computed, inject, nextTick, reactive, ref, watch } from "vue";

import { defaultRule, highlightJson, playgroundError, playgroundKey } from "./playground";

const state = inject(playgroundKey);
if (!state) throw new Error("Banner playground must be rendered inside the site layout.");
const { config } = state;
const rule = reactive(defaultRule());
const enabled = ref(true);
const includeLink = ref(true);
const linkText = ref("Read the guide");
const linkHref = ref("/guide/getting-started");
const icon = ref("");
const error = ref("");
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
const snippet = computed(() => JSON.stringify(exported.value, null, 2));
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
    for (const storage of [localStorage, sessionStorage]) {
      storage.removeItem("vitepress-plugin-banner:dismissed:playground");
    }
    // Unmount only the banner, not this page and its editor state.
    const previous = config.value;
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
  await nextTick();
  await showAgain();
}
</script>

<template>
  <div class="banner-playground">
    <p>
      The preview is the real banner on this page. Content-bottom appears below the editor;
      page-bottom stays at the viewport edge. Use the site appearance toggle to compare light and
      dark.
    </p>
    <div class="playground-actions">
      <button type="button" @click="showAgain">Show again</button>
      <button type="button" @click="reset">Reset defaults</button>
    </div>
    <details class="custom-block details">
      <summary>Configuration</summary>
      <p>
        Copy this JSON into <code>themeConfig</code> in your VitePress configuration. The playground
        uses a fixed ID; give each real announcement its own ID.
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
    </form>
  </div>
</template>
