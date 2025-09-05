<template>
  <div class="custom-gen-code-container">
    <tiny-button
      type="text"
      class="custom-gen-code-button"
      :icon="IconPagelink"
      title="下载页面代码"
      @click="handleDownloadPageCode"
    ></tiny-button>
    <tiny-button
      type="text"
      class="custom-gen-code-button"
      :icon="IconTotalNolume"
      title="下载应用代码"
      @click="handleDownloadAppCode"
    ></tiny-button>
  </div>
</template>

<script setup>
import { TinyButton } from "@opentiny/vue";
import { iconTotalNolume, iconPagelink } from "@opentiny/vue-icon";
import { getPageCode } from "./getPageCode";
import { getAppSchema } from "./getAppCode";

const IconTotalNolume = iconTotalNolume();
const IconPagelink = iconPagelink();

const handleDownloadAppCode = () => {
  console.log("点击下载应用代码");
  getAppSchema();
};

const handleDownloadPageCode = () => {
  console.log("点击下载页面代码");
  getPageCode();
};
</script>

<style lang="less" scoped>
.custom-gen-code-container {
  .tiny-button.custom-gen-code-button {
    padding: 0;
    :deep(.tiny-svg) {
      margin-right: 0;
    }
  }
}
.content {
  padding: 12px;
}
</style>
