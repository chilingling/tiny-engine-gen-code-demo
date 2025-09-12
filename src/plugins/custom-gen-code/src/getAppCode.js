import {
  useCanvas,
  getMetaApi,
  META_SERVICE,
  getMergeMeta,
  useBlock,
  META_APP,
} from "@opentiny/tiny-engine";
import { fs } from '@opentiny/tiny-engine-utils'
import JSZIP from "jszip";
import { fetchMetaData, fetchPageList, fetchBlockSchema, fetchAppSchema } from "./http";
import packageJson from "./packageJson";
import mdTemplate from "./mdTemplate.md?raw";
import indexHtml from "./index.html?raw";
import customGenUtilsPlugin from "./customGenUtils";

/**
 * 获取必要的参数
 * @returns 获取参数
 */
const getParams = () => {
  const { isBlock, getCurrentPage } = useCanvas();
  const { getCurrentBlock } = useBlock();
  const params = {
    // 平台 id
    platform: getMergeMeta("engine.config")?.platformId
  };
  const paramsMap = new URLSearchParams(location.search);
  // 应用 id
  params.app = paramsMap.get("id");
  // 租户 id
  params.tenant = paramsMap.get("tenant");

  // 当前正在编辑页面是区块
  if (isBlock()) {
    const block = getCurrentBlock();
    params.id = block?.id;
    params.type = "Block";
  } else {
    const page = getCurrentPage();
    params.id = page?.id;
    params.type = "Page";
  }

  return params;
};

// 获取所有页面详情
const getAllPageDetails = async (pageList) => {
  const detailPromise = pageList.map(({ id }) =>
    getMetaApi(META_APP.AppManage).getPageById(id)
  );
  const detailList = await Promise.allSettled(detailPromise);

  return detailList
    .map((item) => {
      if (item.status === "fulfilled" && item.value) {
        return item.value;
      }
    })
    .filter((item) => Boolean(item));
};

// 出码
// - 获取所有页面 schema
// - 获取所有区块 schema
// - 获取应用信息（i18n、 datasource、 globalState 等等）
// - 组装应用信息
const getPreGenerateInfo = async () => {
  // 获取必要的参数
  const params = getParams();
  // 获取应用 id
  const { id } = getMetaApi(META_SERVICE.GlobalService).getBaseInfo();
  // 通过出码元服务，拿到 getAllNestedBlocksSchema、 generateAppCode 两个方法
  const { getAllNestedBlocksSchema, generateAppCode } = getMetaApi(
    META_SERVICE.GenerateCode
  );

  const promises = [
    // 获取应用 schema
    fetchAppSchema(id),
    // 获取页面依赖的关联应用数据: i18n/dataSource等
    fetchMetaData(params),
    // 获取页面列表
    fetchPageList(params.app),
  ];

  const [appData, metaData, pageList] = await Promise.all(promises);
  // 根据获取的页面列表，获取所有页面的详情
  const pageDetailList = await getAllPageDetails(pageList);

  // 这里需要手动传入 blockSet 的原因是多页面可能会存在重复的区块
  const blockSet = new Set();
  // 获取所有页面引用的区块详情
  const list = pageDetailList.map((page) =>
    getAllNestedBlocksSchema(page.page_content, fetchBlockSchema, blockSet)
  );
  const blocks = await Promise.allSettled(list);

  const blockSchema = [];
  // 遍历获取的区块详情，组装成区块 schema列表，用于出码
  blocks.forEach((item) => {
    if (item.status === "fulfilled" && Array.isArray(item.value)) {
      blockSchema.push(...item.value);
    }
  });

  // 处理 i18n 对象中可能为 null 的情况
  if (metaData.i18n) {
    Object.keys(metaData.i18n).forEach((langKey) => {
      metaData.i18n[langKey] = metaData.i18n[langKey] || {};
    });
  } else {
    metaData.i18n = {};
  }

  // 组装出码所需的应用 schema：
  const appSchema = {
    // metaData 包含dataSource、utils、i18n、globalState
    ...metaData,
    // 页面 schema
    pageSchema: pageDetailList.map((item) => {
      const { page_content, ...meta } = item;

      return {
        ...page_content,
        meta: {
          ...meta,
          router: meta.route,
        },
      };
    }),
    blockSchema,
    // 物料数据
    componentsMap: [...(appData.componentsMap || [])],
    // 物料依赖
    packages: [...(appData.packages || [])],
    meta: {
      ...(appData.meta || {}),
    },
  };

  // 示例1：默认的出码
  const res = await generateAppCode(appSchema);

  // 示例2: 使用官方插件出码配置：自定义出码 prettier 配置
  // const res = await generateAppCode(
  //   appSchema,
  //   {
  //     pluginConfig: {
  //       formatCode: {
  //         semi: true,
  //         singleQuote: true,
  //         printWidth: 120,
  //         trailingComma: 'all',
  //         endOfLine: 'auto',
  //         tabWidth: 2
  //       }
  //     } 
  //   }
  // );

  // 示例3: 使用官方插件出码配置：替换基础模板工程
  // const res = await generateAppCode(
  //   appSchema,
  //   {
  //     pluginConfig: {
  //       template: {
  //         template: function (schema, context) {
  //           return [
  //             {
  //               fileType: 'md',
  //               fileName: 'README.md',
  //               path: '.',
  //               fileContent: mdTemplate
  //             },
  //             {
  //               fileType: 'json',
  //               fileName: 'package.json',
  //               path: '.',
  //               fileContent: packageJson()
  //             },
  //             {
  //               fileType: 'html',
  //               fileName: 'index.html',
  //               path: '.',
  //               fileContent: indexHtml
  //             }
  //           ]
  //         }
  //       }
  //     } 
  //   }
  // );

  // 示例4: 支持 v-xxx 指令。使用自定义页面出码插件
  // const handleDirectiveProp = (schemaData = {}, globalHooks, config) => {
  //   const { attributes, schema: { props = {} } = {} } = schemaData || {}
  //   const directiveProps = Object.entries(props)
  //     ?.filter(([key]) => key.startsWith('v-'))
  //     .map(([key, value]) => {
  //       let attrValue = ''

  //       if (value) {
  //         if (value?.type === "JSExpression") {
  //           attrValue = `${key}="${(value.value || '').replace(/this\./g, '')}"`
  //         }
  //         // 其他类型处理
  //         // else if (value?.type === "JSFunction") {
  //         // }
  //         // ... 其他类型处理
  //         else {
  //            // 默认处理
  //           attrValue = `${key}="${value}"`
  //         }
  //       } else {
  //         // v-xxx 指令属性没有值
  //         attrValue = key
  //       }

  //       // 删除 props 中的指令属性，阻止后续出码解析处理
  //       delete props[key]

  //       return attrValue
  //     })

  //   attributes.push(...directiveProps)
  // }

  // const res = await generateAppCode(
  //   appSchema,
  //   {
  //     pluginConfig: {
  //       page: {
  //         sfcConfig: {
  //           hooks: {
  //             genTemplate: [handleDirectiveProp]
  //           }
  //         }
  //       },
  //       block: {
  //         sfcConfig: {
  //           hooks: {
  //             genTemplate: [handleDirectiveProp]
  //           }
  //         }
  //       }
  //     } 
  //   }
  // );

  // 示例5: 出码解析自定义组件协议。使用自定义页面出码插件往 vue 页面中增加 import 语句
  // 假设我们增加了这样的自定义属性：
  /**
   * 
   * {
   *    componentName: "TinyGrid",
   *    props: {
   *      components: [
   *        {
   *           component: "TinyInput"
   *        },
   *       {
   *          component: "TinyButton"
   *       }
   *      ]
   *   }
   * }
   */

  // 我们需要增加插件解析自定义的属性，增加 import 语句。
  const handleImportCustomComponent = (schemaData = {}, globalHooks, config) => {
    const { schema: { props = {} } = {} } = schemaData || {}

    console.log('config.componentsMap', config.componentsMap)

    const traverseProps = (props) => {
      if (!props || typeof props !== 'object') {
        return
      }

      if (Array.isArray(props)) {
        for (const item of props) {
          traverseProps(item)
        }
        return
      }

      for (const key of Object.keys(props)) {
        const value = props[key]

        if (key === 'component' && typeof value === 'string') {
          const componentConfig = (config.componentsMap || []).find((cfg) => cfg.componentName === value)

          if (componentConfig) {
            const { package: pkgName, destructuring, componentName, exportName } = componentConfig
            globalHooks.addImport(pkgName, { destructuring, componentName, exportName })

            // 将 value 替换成变量
            props[key] = {
              type: 'JSExpression',
              value
            }
          }
        }

        traverseProps(value)
      }
    }

    traverseProps(props)
  }

  // const res = await generateAppCode(
  //   appSchema,
  //   {
  //     pluginConfig: {
  //       page: {
  //         sfcConfig: {
  //           hooks: {
  //             genTemplate: [handleImportCustomComponent]
  //           }
  //         }
  //       },
  //       block: {
  //         sfcConfig: {
  //           hooks: {
  //             genTemplate: [handleImportCustomComponent]
  //           }
  //         }
  //       }
  //     } 
  //   }
  // );

  // 示例6: 替换官方插件实现：自定义方法类型的 utils 为 function 类型
  // const res = await generateAppCode(
  //   appSchema,
  //   {
  //     customPlugins: {
  //       utils: customGenUtilsPlugin(),
  //       transformStart: [],
  //       transform: [],
  //       transformEnd: []
  //     }
  //   }
  // );

  // 示例7: 进阶：新增插件，对出码进行处理，匹配您的业务逻辑
  // 新增插件示例：
  function customNewPlugin (options = {}) {
    return {
      name: 'custom-generateCode-plugin-new',
      description: 'transform new schema to new code',
      run(schema) {
        console.log('我是自定义的新增插件')

        return {
          fileType: 'js',
          fileName: 'new.js',
          path: '.',
          fileContent: 'function newPlugin() { console.log("我是自定义的新增插件") }'
        }
      }
    }
  }

  // const res = await generateAppCode(
  //   appSchema,
  //   {
  //     customPlugins: {
  //       transformStart: [],
  //       transform: [customNewPlugin()],
  //       transformEnd: []
  //     }
  //   }
  // );


  // 处理出码结果
  const { genResult = [] } = res || {};
  const fileRes = genResult.map(({ fileContent, fileName, path, fileType }) => {
    const slash = path.endsWith("/") || path === "." ? "" : "/";
    let filePath = `${path}${slash}`;
    if (filePath.startsWith("./")) {
      filePath = filePath.slice(2);
    }
    if (filePath.startsWith(".")) {
      filePath = filePath.slice(1);
    }

    if (filePath.startsWith("/")) {
      filePath = filePath.slice(1);
    }

    return {
      fileContent,
      filePath: `${filePath}${fileName}`,
      fileType,
    };
  });

  console.log("fileRes", fileRes);

  return fileRes;
};

/**
 * 打包成 zip 包下载
 * @param {*} filesInfo 
 * @param {*} zipName 
 * @returns 
 */
const writeZip = (filesInfo, zipName) => {
  const zip = new JSZIP();
  filesInfo.forEach(({ filePath, fileContent }) => {
    const file = filePath.split("/");
    // 文件路径最后就是文件名
    const fileName = file.pop();
    // 文件路径
    const path = file.join("/");

    // 如果文件路径不为空，则创建文件夹
    if (path) {
      zip.folder(path).file(fileName, fileContent);
    } else {
      zip.file(fileName, fileContent);
    }
  });
  // 把打包的内容异步转成blob二进制格式
  return zip.generateAsync({ type: "blob" }).then((content) => {
    const downloadLink = document.createElement("a");
    downloadLink.download = zipName;
    downloadLink.style.display = "none";
    downloadLink.href = URL.createObjectURL(content);
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  });
};

export const getAppSchema = async () => {
  // 1. 获取所有页面的 schema
  // 2. 获取所有区块的 schema
  // 3. 获取应用信息
  // 4. 组装信息
  // 获取出码
  const files = await getPreGenerateInfo();
  // 方式1: 直接写入到本地。
  // 基于 window.showDirectoryPicker 获取本地直接写入文件权限
  // 限制：仅支持 https 或者是 localhost。
  // fs.writeFiles(undefined, files, "my-custom-gen-code");
  // 方式2: 打包成 zip，下载 zip 包
  writeZip(files, "my-custom-gen-code");
};

