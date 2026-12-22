<script setup lang="ts">
import { computed, ref, useId, watch } from "vue";

import { highlightCode } from "./highlight-code";

/* oxlint-disable vue/max-props -- Both panes share editing and accessibility options. */
const {
  language,
  label,
  copyLabel,
  describedby,
  placeholder = "",
  readonly = false,
} = defineProps<{
  language: "css" | "html";
  label: string;
  copyLabel: string;
  describedby: string;
  placeholder?: string;
  readonly?: boolean;
}>();
/* oxlint-enable vue/max-props */
const model = defineModel<string>({ required: true });
const id = useId();
const layer = ref<HTMLPreElement>();
const input = ref<HTMLTextAreaElement>();
const highlighted = computed(() => highlightCode(model.value || placeholder, language));

function syncScroll() {
  if (input.value && layer.value) {
    layer.value.scrollTop = input.value.scrollTop;
    layer.value.scrollLeft = input.value.scrollLeft;
  }
}
watch(model, syncScroll, { flush: "post" });
</script>

<template>
  <div class="playground-code-field">
    <label :for="id">{{ label }}</label>
    <div class="playground-code" :class="[`language-${language}`, { 'is-placeholder': !model }]">
      <button
        type="button"
        class="copy"
        :aria-label="copyLabel"
        :title="copyLabel"
        :disabled="readonly && !model"
        data-copied="Copied"
      ></button>
      <span class="lang">{{ language }}</span>
      <pre
        ref="layer"
        aria-hidden="true"
      ><code><template v-for="(line, index) in highlighted" :key="index"><span class="line"><span v-for="(token, tokenIndex) in line" :key="tokenIndex" :style="token.htmlStyle">{{ token.content }}</span></span>{{ index < highlighted.length - 1 ? "\n" : "" }}</template></code></pre>
      <textarea
        :id="id"
        ref="input"
        v-model="model"
        :readonly="readonly"
        :placeholder="placeholder"
        :aria-describedby="describedby"
        :spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        wrap="off"
        @scroll="syncScroll"
      />
    </div>
  </div>
</template>
