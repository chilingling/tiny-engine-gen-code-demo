import { getMetaApi, META_SERVICE } from "@opentiny/tiny-engine";

const HEADER_LOWCODE_ORG = "x-lowcode-org";

// 获取应用 schema
export const fetchAppSchema = async (id) =>
  getMetaApi(META_SERVICE.Http).get(`/app-center/v1/api/apps/schema/${id}`);

// 获取页面依赖的关联应用数据: i18n/dataSource等
export const fetchMetaData = async ({
  platform,
  app,
  type,
  id,
  history,
  tenant,
} = {}) =>
  id
    ? getMetaApi(META_SERVICE.Http).get("/app-center/api/preview/metadata", {
        headers: { [HEADER_LOWCODE_ORG]: tenant },
        params: { platform, app, type, id, history },
      })
    : {};

// 获取页面列表
export const fetchPageList = (appId) =>
  getMetaApi(META_SERVICE.Http).get(`/app-center/api/pages/list/${appId}`);

// 获取区块 schema
export const fetchBlockSchema = async (blockName) =>
  getMetaApi(META_SERVICE.Http).get(
    `/material-center/api/block?label=${blockName}`
  );
