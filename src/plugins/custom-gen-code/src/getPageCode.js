import { toRaw } from "vue";
import {
  useCanvas,
  getMetaApi,
  META_SERVICE,
  useBlock,
} from "@opentiny/tiny-engine";
import { fetchAppSchema } from "./http";

const getCurrentPageInfo = () => {
  // 第一步：获取当前页面 Or 区块 schema
  const { isBlock, getCurrentPage, getSchema } = useCanvas();
  const isBlockType = isBlock();

  // 当前编辑的页面类型是区块
  if (isBlockType) {
    // 区块
    const { getCurrentBlock } = useBlock();
    const block = getCurrentBlock();
    const blockInfo = {
      ...block,
      page_content: getSchema(),
    };
    return blockInfo;
  }

  const pageSchema = getSchema();
  const currentPage = getCurrentPage();
  // 当前编辑的页面类型是页面
  const pageInfo = {
    ...currentPage,
    page_content: pageSchema,
  };

  return pageInfo;
};

const getAppData = async () => {
  const searchParams = new URLSearchParams(location.search);
  const appData = await fetchAppSchema(searchParams.get("id"));

  return appData;
};


export async function getPageCode() {
  // 第一步：获取当前页面 Or 区块 schema
  const pageInfo = getCurrentPageInfo();

  // 第二步：调用出码元服务，得到页面出码
  const { generatePageCode } = getMetaApi(META_SERVICE.GenerateCode);
  const appData = await getAppData();
  const code = generatePageCode(
    toRaw(pageInfo.page_content),
    appData?.componentsMap || [],
    {
      blockRelativePath: "@/components",
    }
  );

  // 可选：根据自身业务逻辑进行调整：代码下载、代码上传等等
  // 第三步：将 code 保存为 FileName.vue，下载到本地
  const fileName = `${pageInfo.name}.vue`;
  const blob = new Blob([code], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
  a.remove();
}